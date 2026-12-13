# Mritha voice chat

The page starts a web worker on opening. The worker loads the 8-bit SmolLM2-135M-Instruct model from Hugging Face and applies the chat adapter to its next-token scores. The model receives recent conversation turns up to a token limit. Direct identity and name-recall questions use the saved transcript, along with a few common requests that need unavailable live information.

Start voice chat and speak. A final microphone transcript submits the turn automatically. Mute mic pauses capture. Stop reply interrupts generation or playback. End voice chat stops the session. The model streams words into the transcript. As sentences become available, the page queues them for browser speech synthesis. It prefers English voices marked Natural, Neural, Premium or Enhanced. Voice availability and playback latency depend on the browser and operating system. Dictation uses the browser's speech recognition service.

Completed conversations are saved in this browser's local storage. Use the conversation menu to reopen one. Opening an old conversation displays the messages silently. Clearing this site's browser data removes its saved conversations.

## Chat adaptation

The adapter is a trained output bias for 113 vocabulary tokens. The browser adds these learned values during generation. Training kept the quantized base weights fixed. The 18 training examples and four separate evaluation examples are small, hand-written conversations. Visitor chats are never included in training.

To reproduce or extend training, serve the site over localhost or HTTPS. In its browser developer console run:

    const { train } = await import('./training/fit.js');
    const result = await train(console.log);
    console.log(JSON.stringify(result));

Save the JSON as chat-adapter.json, test replies and compare the evaluation results before publishing. The training script uses teacher forcing and stochastic gradient descent on assistant tokens, including the end-of-turn token. The evaluation reports average token cross-entropy in nats. The initial evaluation scored 1.853 before adaptation and 1.784 after adaptation over 39 tokens. Four conversations do not establish general chat quality.

## Improvements to test next

1. Expand the examples with original or permissioned multi-turn conversations. Keep a separate set of unseen conversations covering corrections, follow-ups, uncertainty, and remembering names. Compare responses side by side.
2. If mistakes persist across these tests, fine-tune a LoRA adapter on the original floating-point model. Merge, export to ONNX, quantize and compare against the browser model on the same cases.
3. Measure time from the end of a spoken turn to the first visible token and first spoken sentence, both on the first visit and with the model cached. Try a WebGPU backend on supported devices and retain the existing CPU path.
4. For a consistent voice across devices, evaluate a dedicated streaming text-to-speech model against the browser voices. Compare pronunciation, startup delay, download size and hosting cost before switching.
