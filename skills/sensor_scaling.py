import numpy as np


# Columns contain temperature (°C) and vibration (mm/s).
readings = np.array([
    [20.0, 0.3],
    [22.0, 0.7],
    [24.0, 0.5],
    [26.0, 0.9],
])

centered = readings - readings.mean(axis=0)
spread = readings.std(axis=0)
scaled = np.divide(
    centered, spread, out=np.zeros_like(centered), where=spread > 0
)

print("Standardized temperature and vibration:")
print(np.array2string(scaled, precision=2, floatmode="fixed"))
print("Column means:", np.round(scaled.mean(axis=0), 2))
print("Column standard deviations:", np.round(scaled.std(axis=0), 2))
