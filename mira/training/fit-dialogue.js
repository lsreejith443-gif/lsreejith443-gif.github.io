import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js';
env.allowLocalModels=false;
env.backends.onnx.wasm.numThreads=1;
const examples={
  "train": [
    [
      "Write a calculator in Python.",
      "I keep our conversation code-free. What would you like to calculate?"
    ],
    [
      "Give me a SQL query.",
      "I can talk through what you want to find out, but I don't write code."
    ],
    [
      "The sun goes around Earth, right?",
      "Earth orbits the Sun. The Sun appears to cross the sky because Earth rotates."
    ],
    [
      "Two plus two is five.",
      "Two plus two is four. Adding two more to a pair gives four."
    ],
    [
      "I had a rough day.",
      "That sounds exhausting. Want to tell me what happened?"
    ],
    [
      "Can we just chat?",
      "Of course. What's on your mind?"
    ],
    [
      "I don't want advice.",
      "Okay. I'm here to listen."
    ],
    [
      "That thing we talked about worked.",
      "I'm glad to hear that. Which thing do you mean?"
    ],
    [
      "You must feel cold today.",
      "I don't feel temperature, but I can chat with you about your day."
    ],
    [
      "I am learning guitar.",
      "That's exciting. What song would you like to play?"
    ],
    [
      "Bananas grow underground.",
      "Bananas grow above ground in bunches. Some other foods, like potatoes, grow underground."
    ],
    [
      "I have no idea what to say.",
      "We can start small. How's your day going?"
    ]
  ],
  "evaluation": [
    [
      "Make a JavaScript function.",
      "I can talk through the idea with you, but I don't write code."
    ],
    [
      "The Moon makes its own light, right?",
      "The Moon reflects sunlight. That's what makes it visible to us."
    ],
    [
      "My interview is tomorrow, and I feel nervous.",
      "That makes sense. What part of the interview worries you most?"
    ],
    [
      "It happened again.",
      "What happened? I want to make sure I understand."
    ]
  ]
};
export const persona="You are Mritha, a friendly voice conversation partner. Use one or two clear sentences. Never write code, commands, scripts, or pseudocode. Correct clear factual mistakes politely and give a short reason. Ask one clarifying question when details are missing. Admit uncertainty. Keep your identity separate from the user.";
// Fit an additive output bias with teacher-forced next-token cross-entropy.
// Only assistant tokens and the end-of-turn token contribute to the gradient.
const model='onnx-community/Qwen2.5-0.5B-Instruct';
const revision='22942cb7d7ba4cc81bb4673549ca4d4614469b5e';

export async function train(report=()=>{}){
  const generator=await pipeline('text-generation',model,{device:'wasm',dtype:'int8',revision});
  const tokenizer=generator.tokenizer;
  const bias=new Map();
  async function runSplit(rows,training){
    let count=0,baseLoss=0,tunedLoss=0;
    for(const [question,answer] of rows){
      const inputs=tokenizer.apply_chat_template([{role:'system',content:persona},{role:'user',content:question}],{add_generation_prompt:true,return_dict:true});
      const targets=[...tokenizer.encode(answer,{add_special_tokens:false}),tokenizer.model.convert_tokens_to_ids(['<|im_end|>'])[0]];
      let index=0;
      const forceTarget=(_,scores)=>{
        const values=scores.data, target=targets[index++];
        let max=-Infinity;
        for(const x of values)max=Math.max(max,x);
        let total=0;
        for(const x of values)total+=Math.exp(x-max);
        const probabilities=new Map();
        if(training && !bias.has(target))bias.set(target,0);
        let adjustedTotal=total;
        for(const [id,b] of bias){
          const base=Math.exp(values[id]-max);
          const adjusted=base*Math.exp(b);
          adjustedTotal+=adjusted-base;
          probabilities.set(id,adjusted);
        }
        baseLoss+=Math.log(total)+max-values[target];
        tunedLoss+=Math.log(adjustedTotal)+max-values[target]-(bias.get(target)||0);
        if(training)for(const [id,b] of bias){
          const gradient=Number(id===target)-probabilities.get(id)/adjustedTotal-0.018*b;
          bias.set(id,Math.max(-0.75,Math.min(0.75,b+0.17*gradient)));
        }
        count++;values.fill(-Infinity);values[target]=0;return scores;
      };
      await generator.model.generate({...inputs,do_sample:false,max_new_tokens:targets.length,repetition_penalty:1,logits_processor:[forceTarget]});
      report(question);
    }
    return {tokens:count,baseLoss:baseLoss/count,tunedLoss:tunedLoss/count};
  }
  await runSplit(examples.train,true);
  const evaluation=await runSplit(examples.evaluation,false);
  return {model,revision,trainingExamples:examples.train.length,evaluationExamples:examples.evaluation.length,evaluation,bias:[...bias].map(([id,b])=>[id,Number(b.toFixed(6))])};
}
