from io import StringIO

import pandas as pd


sample = """topic,minutes
 Python ,25
Linear algebra,40
Python,35
PyTorch,30
Linear algebra,20
PyTorch,missing
"""

sessions = pd.read_csv(StringIO(sample))
sessions["topic"] = sessions["topic"].str.strip()
sessions["minutes"] = pd.to_numeric(sessions["minutes"], errors="coerce")
valid = sessions.dropna(subset=["topic", "minutes"])
valid = valid.loc[valid["topic"].ne("")]

summary = valid.groupby("topic")["minutes"].agg(
    sessions="count", total_minutes="sum", average_minutes="mean"
)

print(summary.to_string(float_format=lambda value: f"{value:.1f}"))
print(f"Rows excluded: {len(sessions) - len(valid)}")
