#!/usr/bin/env python3
"""An ONNX model of the plain convolution kind as the small file the part finder reads (vendor/any-face/).

    python tools/convert_onnx.py model.onnx vendor/any-face/points.bin --side 192

Weights become 8-bit numbers with one scale for each output. What only turns the outputs round for other runtimes (Transpose,
Reshape and the like at the very end) is left out: the finder has the channels last anyway. Needs onnx and numpy; only to make the file again.
"""
from __future__ import annotations

import argparse
import json
import struct

import numpy as np
import onnx
from onnx import numpy_helper

ENDS = {"Transpose", "Reshape", "Sigmoid", "Identity"}


def convert(src: str, dst: str, side: int) -> None:
    graph = onnx.load(src).graph
    W = {t.name: numpy_helper.to_array(t) for t in graph.initializer}
    for n in graph.node:
        if n.op_type == "Constant":
            W[n.output[0]] = numpy_helper.to_array(n.attribute[0].t)
    tensors, blob, steps, at, shape = [], bytearray(), [], {}, {}

    def put(a, weight=False):
        t = {"shape": list(a.shape)}; a = a.astype(np.float32)
        if weight:
            f = a.reshape(a.shape[0], -1); s = np.maximum(np.abs(f).max(1), 1e-9) / 127
            t.update(type="i8", scale=len(blob)); blob.extend(s.astype("<f4").tobytes()); t["at"] = len(blob)
            blob.extend(np.round(f / s[:, None]).astype(np.int8).tobytes()); blob.extend(b"\0" * (-len(blob) % 4))
        else:
            t.update(type="f4", at=len(blob)); blob.extend(a.astype("<f4").tobytes())
        tensors.append(t); return len(tensors) - 1

    def new(name, s): shape[name] = s; tensors.append({"shape": s}); at[name] = len(tensors) - 1; return at[name]

    first = next(i.name for i in graph.input if i.name not in W); new(first, [1, side, side, 3]); same_as = {}
    for n in graph.node:
        a = {x.name: onnx.helper.get_attribute_value(x) for x in n.attribute}; i = [same_as.get(x, x) for x in n.input]; o = n.output[0]; k = n.op_type
        if k == "Constant": continue
        if k in ENDS: same_as[o] = i[0]; continue
        S = shape[i[0]]
        if k in ("Relu", "Clip"):
            step = steps[-1]
            if step["out"] != [at[i[0]]] or "activation" in step: raise SystemExit("an activation that does not follow its step")
            step["activation"] = 1 if k == "Relu" else 3; same_as[o] = i[0]; continue
        if k == "Conv":
            K, C = W[i[1]], S[3]; groups = a.get("group", 1); st = a["strides"][0]; p = a["pads"][0]; w = K.shape[2]
            if groups == 1: K, kind = K.transpose(0, 2, 3, 1), "conv"
            elif groups == C == K.shape[0]: K, kind = K[:, 0], "depthwise"
            else: raise SystemExit(f"groups {groups} of {C}")
            v = (S[1] + 2 * p - w) // st + 1; inputs = [at[i[0]], put(K, True)] + ([put(W[i[2]])] if len(i) > 2 else [])
            steps.append({"kind": kind, "in": inputs, "out": [new(o, [1, v, v, K.shape[0]])], "strideX": st, "strideY": st, "edge": p})
        elif k == "MaxPool":
            w, st, p = a["kernel_shape"][0], a["strides"][0], a.get("pads", [0])[0]; v = (S[1] + 2 * p - w) // st + 1
            steps.append({"kind": "maxPool", "in": [at[i[0]]], "out": [new(o, [1, v, v, S[3]])], "width": w, "height": w, "strideX": st, "strideY": st, "edge": p})
        elif k == "Resize":
            if a.get("mode", b"nearest") != b"nearest": raise SystemExit("only the nearest point")
            steps.append({"kind": "larger", "in": [at[i[0]]], "out": [new(o, [1, S[1] * 2, S[2] * 2, S[3]])]})
        elif k == "Add": steps.append({"kind": "add", "in": [at[x] for x in i], "out": [new(o, S)]})
        else: raise SystemExit(f"a step the finder does not know: {k}")
    outputs = [at[same_as.get(o.name, o.name)] for o in graph.output]
    head = json.dumps({"tensors": tensors, "steps": steps, "inputs": [at[first]], "outputs": outputs}, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    with open(dst, "wb") as f: f.write(b"FNET" + struct.pack("<I", len(head)) + head + bytes(blob))
    print(dst, 8 + len(head) + len(blob), "bytes,", len(steps), "steps")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model"); parser.add_argument("target"); parser.add_argument("--side", type=int, required=True)
    args = parser.parse_args(); convert(args.model, args.target, args.side)
