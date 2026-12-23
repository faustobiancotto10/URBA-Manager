"""Check the orientation and single-scene contract of a source or built plist."""
from pathlib import Path
import plistlib
import sys

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("Info.plist")
info = plistlib.loads(path.read_bytes())
assert set(info["UISupportedInterfaceOrientations"]) == {
    "UIInterfaceOrientationLandscapeLeft",
    "UIInterfaceOrientationLandscapeRight",
}
assert not info["UIApplicationSceneManifest"]["UIApplicationSupportsMultipleScenes"]
if "UIDeviceFamily" in info:
    assert info["UIDeviceFamily"] == [1]
print("iPhone landscape left and right")
