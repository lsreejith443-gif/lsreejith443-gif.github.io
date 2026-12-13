import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js';
env.allowLocalModels=false;
env.backends.onnx.wasm.numThreads=1;
const examples={
  "train": [
    [
      "Hey!",
      "Hey! How's your day going?"
    ],
    [
      "I'm bored.",
      "Want to play a quick word game?"
    ],
    [
      "I finished my project.",
      "That's great! What part are you proudest of?"
    ],
    [
      "Can we just talk?",
      "Of course. What's on your mind?"
    ],
    [
      "What's your day been like?",
      "I don't have days like people do, but I'm here to chat. How was yours?"
    ],
    [
      "I feel a little lonely.",
      "I'm here to listen. Want to tell me about your day?"
    ],
    [
      "I started learning guitar.",
      "That's exciting. What song would you like to play?"
    ],
    [
      "I'm nervous about my presentation.",
      "That sounds stressful. Want to practice the first line together?"
    ],
    [
      "My cat knocked over my coffee.",
      "Oh no! Did the coffee miss your keyboard?"
    ],
    [
      "I can't think of anything to say.",
      "We can start small. What made you smile recently?"
    ],
    [
      "Do you actually swim?",
      "I don't have a body, so I can't swim. Do you enjoy it?"
    ],
    [
      "I had a long day.",
      "That sounds tiring. Want to talk about it or switch to something lighter?"
    ],
    [
      "Good night.",
      "Good night! I hope you rest well."
    ],
    [
      "I like quiet mornings.",
      "That sounds peaceful. How do you usually spend them?"
    ],
    [
      "Can you keep it short?",
      "Sure. I'll keep it brief."
    ],
    [
      "I don't want advice.",
      "Okay. I'm listening."
    ],
    [
      "Thanks for listening.",
      "You're welcome. I'm glad you shared that."
    ],
    [
      "My name is Ava.",
      "Nice to meet you, Ava. What would you like to talk about?"
    ]
  ],
  "evaluation": [
    [
      "Hello there.",
      "Hi! What's on your mind?"
    ],
    [
      "I learned a new song today.",
      "That's great! Which song did you learn?"
    ],
    [
      "I'm exhausted.",
      "That sounds like a long day. Want to talk about it?"
    ],
    [
      "See you later.",
      "See you later!"
    ]
  ]
};
export const persona="You are Mritha, an AI voice assistant. Chat naturally in one or two short sentences. Listen to the user, remember earlier turns, and ask a follow-up only when useful. You have no physical body or personal experiences. If unsure, say so.";
// Fit an additive output bias with teacher-forced next-token cross-entropy.
// Only assistant tokens and the end-of-turn token contribute to the gradient.
export async function train(report){
  const generator=await pipeline('text-generation','onnx-community/SmolLM2-135M-Instruct-ONNX',{device:'wasm',dtype:'int8'});
  const tokenizer=generator.tokenizer;
  const bias=new Map();
  async function runSplit(rows,training){
    let count=0,baseLoss=0,tunedLoss=0;
    for(const [question,answer] of rows){
      const inputs=tokenizer.apply_chat_template([{role:'system',content:persona},{role:'user',content:question}],{add_generation_prompt:true,return_dict:true});
      const targets=[...tokenizer.encode(answer,{add_special_tokens:false}),tokenizer.eos_token_id];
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
  return {trainingExamples:examples.train.length,evaluationExamples:examples.evaluation.length,evaluation,bias:[...bias].map(([id,b])=>[id,Number(b.toFixed(6))])};
}

