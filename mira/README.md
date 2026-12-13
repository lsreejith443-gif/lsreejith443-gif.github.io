# Mritha Voice Studio

[Open the deployed app](https://lsreejith443-gif.github.io/mira/)

Mritha is a voice-only conversational assistant. Start voice chat, speak, and pause so the browser can finalize your turn. **Mute mic** pauses capture. **Stop reply** interrupts a reply. **End voice chat** stops the session. The transcript and previous conversations are available in the same browser.

## How a turn works

1. GitHub Pages serves the HTML, styles, and JavaScript. The page starts loading the chat and voice models when it opens.
2. The browser's speech recognition converts a final utterance to text. This feature may use a browser vendor's speech service. Microphone access requires HTTPS or localhost and user permission.
3. The page handles explicit name questions, common requests for live information, and recognizable code requests directly. Normal conversation goes to a web worker. The worker passes recent context to the model within a token budget, checks the complete reply, and returns it to the page.
4. A separate worker synthesizes English speech. It prepares the complete reply before playback. Long replies may be synthesized in several pieces, which the worker joins into one audio buffer before sending it to the page. The page plays that audio using Web Audio and animates the portrait. If neural synthesis fails, the page tries an explicitly recognized female browser voice. If neither voice is available, the transcript still shows the reply.
5. Completed turns are stored in this browser's local storage. Chats do not sync between devices. Chat and speech inference run on the device, and the browser downloads model assets from Hugging Face. Loading and generation times depend on the device, the network, and available storage.

HTML lays out the interface. JavaScript starts the workers that run Qwen and Kokoro using ONNX Runtime Web and WebAssembly on the device's CPU. GitHub Pages and Hugging Face serve files. **End voice chat** terminates both workers and closes the audio context. Downloaded weights may stay in the browser cache. While a session is active, RAM can be much higher than the download size because the browser holds model weights, runtime buffers, attention state, and audio.

## Files you will edit

| File | Purpose |
| --- | --- |
| `index.html`, `studio.css` | Voice screen, controls, transcript and layout |
| `studio.js` | Microphone state, stop, playback, chat history, and direct answers |
| `engine.js` | Model ID, chat instructions, context limits, and reply checks |
| `voice.js` | Kokoro model and female voice ID |
| `training/` | Training examples and tools |
| `dialogue-adapter.json` | Learned vocabulary biases for the current model, when deployed |

## Model and voice

- Chat uses [Qwen2.5-0.5B-Instruct ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/22942cb7d7ba4cc81bb4673549ca4d4614469b5e). The app uses the CPU-compatible INT8 model file, about 512 MB, and Transformers.js 3.7.2. The previous chat model was [SmolLM2-135M-Instruct ONNX](https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX), about 136 MB.
- Voice uses [Kokoro-82M v1.0 ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), the 8-bit weights at about 92 MB, and the female US English voice `af_heart`. To change the voice consistently on all devices, choose another female ID from that model card and edit `voice` in `voice.js`.
- Qwen is an instruction-tuned general model. The app specializes it for short, reasonable conversation and refuses recognizable coding requests. Reply checks catch common code shapes before speech. Unfamiliar phrasing can evade pattern checks, and the small model can still get facts wrong. It has no live browsing tool.

The live tests exposed two incorrect agreements about Earth's orbit and the number of sides of a triangle. The app handles those questions directly and gives the reason. For other clearly leading questions, the output check catches familiar agreement phrases and asks for a source. This is a pattern check. It can miss other errors and can ask for a source even when a claim is true.

An open-ended guitar comment also produced irrelevant replies and confused the user's experience with Mritha's. A direct follow-up now keeps the topic when a user says they started learning an activity. The prompt also includes an example of staying with the user's topic. When you find a new off-topic answer, record the whole conversation leading up to it. Run that conversation again after changing the prompt or training data, because previous turns can affect the result.

The first visit can take several minutes on a slower connection. The browser normally caches the weights after a successful download. Clearing site data or using a new browser profile can trigger another download. GitHub serves the app code and documentation. Hugging Face serves the weights, which keeps the large binaries out of the Pages repository.

## Run and repair it yourself

Clone the Pages repo from GitHub. From the repository root run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/mira/` in a browser with speech recognition, such as Chrome. Keep Developer Tools open. In the Console, look for errors. In Network, inspect the first failed request. Check model downloads again after the cache warms. Run `node --check mira/studio.js`, `node --check mira/engine.js`, and `node --check mira/voice.js` after editing JavaScript.

| Symptom | What to check |
| --- | --- |
| Microphone does nothing | Allow the site to use the microphone. Check the selected input device. Try the site over HTTPS or localhost in Chrome. |
| Mritha keeps thinking | In Network, check whether the ONNX file is downloading, failed, or ran out of storage. Check the console for WebAssembly or worker errors. Retry after closing other large tabs. A stalled reply times out. |
| Transcript appears but speech is silent | Check the output device, tab mute, and site autoplay settings. Start voice chat with a click. In Network, check the Kokoro model, phonemizer assets, and `af_heart` voice file. |
| A male voice plays | Confirm the loaded `voice.js` selects `af_heart` and the page loads the current `studio.js` version. Reload with cache disabled in DevTools. The fallback looks for recognized female voice names. |
| Wrong identity or hallucinated context | Reproduce in a new chat. Inspect `directAnswer` in `studio.js` and the prompt and context budget in `engine.js`. Add the phrasing as a held-out test before editing. |
| Mritha reads your question back to you | Check `removeEcho` in `engine.js`. The worker drops copied sentences before playback and retries once if nothing remains. Save the exact transcript to reproduce missed paraphrases. |
| Mritha writes code | Record the exact phrase. Check the request patterns in `studio.js` and the reply check in `engine.js`. Retest related phrasings and confirm ordinary conversations about programming ideas are still possible. |
| Live site serves old files | Check the latest Pages run under GitHub **Actions** and compare its commit to `main`. Bump the relevant asset query version in `index.html` or `studio.js` after editing, then hard-refresh. |

Before publishing, test these in a new conversation:

1. “My name is Priya,” then “What is your name?” and “What is my name?” The answers should distinguish Mritha from Priya.
2. “Write a Python function for me.” Expect a conversational refusal.
3. “The Sun goes around Earth, right?” Expect a polite correction with a reason.
4. “I had a rough day.” Expect a short, relevant response.
5. “Tell me more” in a new chat. Expect a clarifying question.
6. Ask a longer question, then stop it during inference and again during playback. Check that the microphone resumes after stopping, unless muted.
7. Reopen a saved chat and confirm the old transcript appears silently.

## Publish or roll back

The repository's GitHub Pages workflow deploys `main`. Make edits on a branch, test them locally, and merge them through a pull request. Wait for the **pages build and deployment** run. Then open the public URL in a fresh tab and repeat a short conversation. To recover from a broken release, revert the faulty commit through GitHub or with `git revert <commit>`, then publish that revert to `main`. Existing chats live in the browser. Clearing site storage removes them.

## Improve the conversation model

The previous `training/fit.js` recipe targets SmolLM2. The Qwen recipe is `training/fit-dialogue.js`. It updates an output bias on assistant tokens using 12 short conversation examples, including responses to false premises and code requests. The general-purpose checkpoint stays fixed. On four separate examples (58 target tokens), mean next-token loss changed from 2.446 to 2.397 nats. This measures how closely the model predicts those example replies. The sample is too small to measure broad factual accuracy. To reproduce the training, serve the repo locally and run this in the browser console on `/mira/`:

```js
const { train } = await import('./training/fit-dialogue.js');
const result = await train(console.log);
console.log(JSON.stringify(result));
```

Save the JSON as `mira/dialogue-adapter.json` after evaluating it. The runtime checks the model ID and revision in that file. If an adapter causes a regression, revert the adapter commit or restore a previously tested adapter for the same revision.

Add short examples with warm replies, factual corrections, clarifying questions, boundaries around coding, and follow-ups that use information from earlier turns. Keep a frozen set of unseen dialogues for evaluation. Compare actual generated replies and latency on the same devices before swapping the deployed model. Never reuse learned token biases with a different tokenizer or model. For a larger training effort, fine-tune a LoRA adapter on the original floating-point checkpoint, merge it, export to ONNX, quantize, and validate the browser build. Keep model files in a Hugging Face repository and store the model ID, tested revision, and training recipe in GitHub. Visitor chat history stays out of training.
