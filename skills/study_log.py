from collections import Counter
from csv import DictReader
from io import StringIO


sample = """topic,minutes
Python,25
Linear algebra,40
Python,35
PyTorch,30
Linear algebra,20
"""

minutes_by_topic = Counter()
for session in DictReader(StringIO(sample)):
    minutes_by_topic[session["topic"]] += int(session["minutes"])

for topic, minutes in sorted(minutes_by_topic.items()):
    print(f"{topic}: {minutes} min")
print(f"Total: {minutes_by_topic.total()} min")
