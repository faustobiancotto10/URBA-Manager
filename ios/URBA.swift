import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = GameScene.self
        return configuration
    }
}

final class GameScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let screen = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: screen)
        window.rootViewController = GameController()
        self.window = window
        window.makeKeyAndVisible()
    }
}

final class GameController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let game = URL(string: "https://faustobiancotto10.github.io/URBA-Manager/playable/")!
    private let web = WKWebView(frame: .zero)
    private let spinner = UIActivityIndicatorView(style: .large)
    private let retry = UIButton(type: .system)

    // Let UIKit orient the whole scene, including the keyboard and system edges.
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { .landscapeRight }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [] }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var prefersStatusBarHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        overrideUserInterfaceStyle = .dark
        view.backgroundColor = UIColor(red: 0.028, green: 0.067, blue: 0.145, alpha: 1)
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.scrollView.bounces = false
        // viewport-fit=cover and env(safe-area-inset-*) already pad the game.
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(web)
        retry.setTitle("No se pudo abrir URBA · Reintentar", for: .normal)
        retry.setTitleColor(.white, for: .normal)
        retry.addTarget(self, action: #selector(loadGame), for: .touchUpInside)
        for item in [spinner as UIView, retry] {
            item.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(item)
            NSLayoutConstraint.activate([
                item.centerXAnchor.constraint(equalTo: view.centerXAnchor),
                item.centerYAnchor.constraint(equalTo: view.centerYAnchor)
            ])
        }
        loadGame()
    }

    @objc private func loadGame() {
        retry.isHidden = true
        spinner.startAnimating()
        web.load(URLRequest(url: game, cachePolicy: .reloadRevalidatingCacheData))
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, url.scheme == "https",
              url.host == game.host, url.port == nil, url.path == game.path || url.path == game.path + "/index.html"
        else { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        spinner.stopAnimating()
        #if URBA_SIMULATOR_CHECK && targetEnvironment(simulator)
        verifyViewport()
        #endif
    }

    #if URBA_SIMULATOR_CHECK && targetEnvironment(simulator)
    private func verifyViewport() {
        let script = """
        Boolean(document.querySelector('#universe') && innerWidth > innerHeight &&
                getComputedStyle(document.querySelector('#game-frame')).transform === 'none')
        """
        web.evaluateJavaScript(script) { [weak self] value, _ in
            guard let self = self else { return }
            let frame = self.web.bounds
            let safe = self.web.safeAreaInsets
            if self.view.window?.windowScene?.interfaceOrientation.isLandscape == true,
               frame.width > frame.height, safe.bottom > 0, value as? Bool == true {
                let report = "Landscape \(frame.size), safe insets \(safe)"
                let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
                try? report.write(to: url.appendingPathComponent("viewport.txt"), atomically: true, encoding: .utf8)
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.verifyViewport() }
            }
        }
    }
    #endif

    private func failed(_ error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        spinner.stopAnimating()
        retry.isHidden = false
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadGame()
    }

    // Destructive management actions always require the game's confirmation.
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, presentedViewController == nil, view.window != nil else {
            completionHandler(false)
            return
        }
        let alert = UIAlertController(title: "URBA Manager", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Confirmar", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}
