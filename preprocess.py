import runpy
from pathlib import Path


SCRIPT_PATH = Path(__file__).resolve().parent / "nirogya-ml" / "preprocess.py"
runpy.run_path(str(SCRIPT_PATH), run_name="__main__")
