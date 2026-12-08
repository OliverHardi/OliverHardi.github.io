---
title: small-llm
summary: A 100M-parameter GPT-style language model written from scratch in C++ and CUDA, from the tensor library and tokenizer to bf16 pretraining, instruction tuning and a WebGPU chat demo in the browser.
stack: C++ · CUDA · WebGPU
order: 1
tile: large
demo: https://oliverhardi.github.io/small-llm/
repo: https://github.com/OliverHardi/small-llm
# Big numbers shown on the homepage tile (text tiles only)
highlights:
  - value: 100M
    label: parameters
  - value: 5B
    label: training tokens
  - value: 23 h
    label: on one RTX 4070
  - value: 45.4
    label: ARC-Easy, above GPT-2 small
---

A GPT-style language model built from the ground up in C++, with matching CPU and CUDA paths. It covers the full pipeline: tensor operations with hand-written backward passes, a byte-level BPE tokenizer, a data pipeline, pretraining, instruction tuning, checkpointing and browser-based inference.

**5B training tokens · ~48k tokens/s · 23-hour training run on one RTX 4070**
{: .stat-line}

## The model

| Component | Value |
|---|---|
| Parameters | 100.3M |
| Layers | 16 |
| Model width | 640 |
| Attention | 10 heads, causal, RoPE |
| Feed-forward | SwiGLU, hidden size 1728 |
| Normalization | RMSNorm (pre-norm) |
| Vocabulary | 32,768 (tied embeddings) |
| Context length | 2048 tokens |

## Built from scratch

- **Tensor library** with CPU and CUDA versions of every op (matmul, RMSNorm, RoPE, softmax, attention, SwiGLU, cross-entropy), each with a hand-written backward pass and parity tests between the two.
- **CUDA training:** bf16 matmuls through cuBLAS with fp32 accumulation and master weights, optional cuDNN flash attention, a caching GPU allocator and gradient accumulation.
- **AdamW** with a cosine schedule and warmup, and resumable checkpoints.
- **Byte-level BPE tokenizer** with a GPT-2-style pretokenizer.
- **Data pipeline:** parquet reading, tokenization into binary shards, and mixing corpora to a target ratio.
- **Instruction tuning:** a chat template with the loss masked to the assistant's replies.

## Training

Pretrained on about 5B tokens mixed from FineWeb, FineWeb-Edu and Cosmopedia stories. It is deliberately a general-prose model: no code or math corpora, so its limited capacity goes into ordinary English. It was then instruction-tuned on filtered No Robots and everyday-conversations dialogues.

## Results

Zero-shot benchmarks for the pretrained model:

| Model | Params | Tokens | HellaSwag | ARC-Easy | OpenBookQA |
|---|---|---|---|---|---|
| **small-llm** | 100M | 5B | 30.37 | 45.37 | 29.0 |
| Pythia-160m | 160M | 300B | 30.64 | 43.90 | 27.4 |
| GPT-2 small | 124M | 100B | 29.56 | 43.90 | 26.6 |

It performs on par with GPT-2 small and Pythia-160m despite fewer parameters and far less training data. The differences are within the benchmarks' standard error.

The [live demo](https://oliverhardi.github.io/small-llm/) runs the model entirely in your browser with WebGPU. Nothing is sent to a server.
