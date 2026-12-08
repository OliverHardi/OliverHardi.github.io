---
title: Tiny Kokoro
summary: Distilling the Kokoro-82M text-to-speech model into a 1.9M-parameter student, about 43× smaller, that keeps 98% of the original's performance on standard benchmarks.
stack: Python · PyTorch
status: In progress
order: 4
tile: large
# Big numbers shown on the homepage tile (text tiles only)
highlights:
  - value: 1.9M
    label: parameters, down from 82M
  - value: 98%
    label: of the teacher's performance
  - value: 1M
    label: decoder
  - value: 0.9M
    label: encoder
---

Kokoro-82M is a compact, high-quality text-to-speech model. This project distills it into a student model with **1.9M parameters**, about 43× smaller, while keeping **98% of its performance** on the usual speech-synthesis benchmarks.
{: .stat-line}

## How it got that small

**Decoder (~1M parameters).** Most of a TTS model's size usually sits in the decoder that turns acoustic features into a waveform. Here it is replaced with a pulse-train architecture: instead of generating every sample with a large neural network, the decoder builds a periodic pulse train at the predicted pitch and shapes it with a much smaller learned network, a classic source–filter idea from speech processing.

**Encoder (0.9M parameters).** The encoder, which turns text into the features the decoder needs, was shrunk to 0.9M parameters and still works well.

**Distillation.** The student is trained to reproduce the original Kokoro-82M model's outputs, so it learns from the teacher directly instead of from scratch.

More details, benchmark tables and audio samples will follow as the project wraps up.
