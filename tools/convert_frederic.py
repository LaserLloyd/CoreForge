#!/usr/bin/env python3
"""One Keras model of frederic (vendor/pet-finder/) as the small file ui-finder.js reads.

    python tools/convert_frederic.py frederic_bbox.h5 vendor/pet-finder/pet_box.bin

Batch norms are folded into the convolutions and weights become 8-bit numbers with one scale for each output.
Needs h5py and numpy; only to make the file again.
"""
from __future__ import annotations

import json
import struct
import sys

import h5py
import numpy as np


def convert(src, dst):
    h = h5py.File(src, "r"); W = h["model_weights"]; L = json.loads(h.attrs["model_config"])["config"]["layers"]
    def w(name): g = W[name]; return [np.array(g[n]) for n in g.attrs["weight_names"]]
    tensors, blob, steps, at = [], bytearray(), [], {}
    def put(a, weight=False):
        t = {"shape": list(a.shape)}; a = a.astype(np.float32)
        if weight:                                   # one scale for each output: the first axis
            f = a.reshape(a.shape[0], -1); s = np.maximum(np.abs(f).max(1), 1e-9) / 127; t.update(type="i8", scale=len(blob)); blob.extend(s.astype("<f4").tobytes()); t["at"] = len(blob); blob.extend(np.round(f / s[:, None]).astype(np.int8).tobytes()); blob.extend(b"\0" * (-len(blob) % 4))
        else: t.update(type="f4", at=len(blob)); blob.extend(a.astype("<f4").tobytes())
        tensors.append(t); return len(tensors) - 1
    def new(shape): tensors.append({"shape": shape}); return len(tensors) - 1
    shape = {}; bn = {l["inbound_nodes"][0][0][0]: l["name"] for l in L if l["class_name"] == "BatchNormalization"}
    for l in L:
        c, n, k = l["config"], l["name"], l["class_name"]; src_ = [i[0] for i in l["inbound_nodes"][0]] if l["inbound_nodes"] else []
        i = [at[s] for s in src_]
        if k == "InputLayer": shape[n] = [1, 224, 224, 3]; at[n] = new(shape[n]); continue
        S = shape[src_[0]]
        if k == "BatchNormalization": at[n] = i[0]; shape[n] = S; continue
        if k == "ZeroPadding2D": (a, b), (d, e) = c["padding"]; shape[n] = [1, S[1] + a + b, S[2] + d + e, S[3]]; p = len(tensors); tensors.append({"shape": [4, 2], "values": [0, 0, a, b, d, e, 0, 0]}); o = new(shape[n]); steps.append({"kind": "pad", "in": [i[0], p], "out": [o]}); at[n] = o; continue
        if k == "ReLU": steps[-1]["activation"] = 3; at[n] = i[0]; shape[n] = S; continue
        if k == "Add": o = new(S); steps.append({"kind": "add", "in": i, "out": [o]}); at[n] = o; shape[n] = S; continue
        if k == "GlobalMaxPooling2D": o = new([1, 1, 1, S[3]]); steps.append({"kind": "maxPool", "in": i, "out": [o], "width": S[2], "height": S[1], "strideX": 1, "strideY": 1, "same": False}); at[n] = o; shape[n] = [1, 1, 1, S[3]]; continue
        ws = w(n)
        if k == "Dense": K = ws[0].T[:, None, None, :]; b = ws[1]; st = 1; same = False; kind = "conv"
        else:
            K, b, st, same = ws[0], None, c["strides"][0], c["padding"] == "same"; dw = k == "DepthwiseConv2D"; kind = "depthwise" if dw else "conv"
            K = K.transpose(2, 0, 1, 3)[..., 0] if dw else K.transpose(3, 0, 1, 2)          # channel first, for one scale each
            g, be, me, va = w(bn[n]); f = g / np.sqrt(va + 1e-3); K = K * f.reshape(-1, *[1] * (K.ndim - 1)); b = be - me * f
        out = K.shape[0]; s = lambda v: -(-v // st) if same else (v - K.shape[1]) // st + 1; shape[n] = [1, s(S[1]), s(S[2]), out]; o = new(shape[n])
        step = {"kind": kind, "in": [i[0], put(K, True), put(b)], "out": [o], "strideX": st, "strideY": st, "same": same}
        if k == "Dense" and c["activation"] == "relu": step["activation"] = 1
        steps.append(step); at[n] = o
    eps = {l["config"]["epsilon"] for l in L if l["class_name"] == "BatchNormalization"}; assert eps == {0.001}, eps
    head = json.dumps({"tensors": tensors, "steps": steps, "inputs": [at[L[0]["name"]]], "outputs": [at[L[-1]["name"]]]}, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    open(dst, "wb").write(b"FNET" + struct.pack("<I", len(head)) + head + bytes(blob)); print(dst, 8 + len(head) + len(blob))


if __name__ == "__main__":
    convert(sys.argv[1], sys.argv[2])
