"""Create an Evidently report comparing recent labeled text with training data."""
from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd
from evidently import Report
from evidently.presets import DataDriftPreset


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", type=Path, default=Path("dataset_complet.csv"))
    parser.add_argument("--current", type=Path, required=True,
                        help="CSV récent contenant une colonne texte")
    parser.add_argument("--output", type=Path, default=Path("backend/artifacts/data-drift.html"))
    args = parser.parse_args()
    reference = pd.read_csv(args.reference, encoding="utf-8-sig")["texte"].dropna().to_frame()
    current = pd.read_csv(args.current, encoding="utf-8-sig")["texte"].dropna().to_frame()
    report = Report([DataDriftPreset()])
    snapshot = report.run(reference_data=reference, current_data=current)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    snapshot.save_html(str(args.output))
    print(f"Rapport de dérive enregistré: {args.output}")


if __name__ == "__main__":
    main()
