from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
INPUT_PATH = BASE_DIR / "dataset" / "nirogya_training_dataset.csv"
OUTPUT_PATH = BASE_DIR / "dataset" / "processed_dataset.csv"


def main():
    print("Loading:", INPUT_PATH)
    df = pd.read_csv(INPUT_PATH)

    print("Initial shape:", df.shape)
    print("Columns:", df.columns.tolist())

    categorical_columns = [
        column
        for column in ("district", "location", "primary_source")
        if column in df.columns
    ]
    if not categorical_columns:
        raise ValueError(
            "The training dataset has no supported categorical columns "
            "(district, location, primary_source)."
        )

    df = pd.get_dummies(
        df,
        columns=categorical_columns,
        drop_first=True,
        dtype=int,
    )

    print("Processed shape:", df.shape)
    print("Saving to:", OUTPUT_PATH)
    df.to_csv(OUTPUT_PATH, index=False)


if __name__ == "__main__":
    main()
