import torch
from torch import nn


x = torch.tensor([[-2.0], [-1.0], [0.0], [1.0], [2.0]])
y = 2 * x + 1

model = nn.Linear(1, 1)
with torch.no_grad():
    model.weight.zero_()
    model.bias.zero_()

loss_fn = nn.MSELoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.15)
initial_loss = loss_fn(model(x), y).item()

for _ in range(80):
    loss = loss_fn(model(x), y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()

with torch.no_grad():
    final_loss = loss_fn(model(x), y).item()
    prediction = model(torch.tensor([[4.0]])).item()

print(f"Training loss: {initial_loss:.4f} -> {final_loss:.4f}")
print(f"Learned slope: {model.weight.item():.2f}")
print(f"Learned intercept: {model.bias.item():.2f}")
print(f"Prediction at x=4 (held out): {prediction:.2f}")
