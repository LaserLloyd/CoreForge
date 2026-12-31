"""The network of RIFE 4.25, only what drawing a picture needs. From the author's own model file (train_log/IFNet_HDv3.py and
model/warplayer.py of https://github.com/hzwer/Practical-RIFE), shortened. Its license:

MIT License

Copyright (c) 2021 hzwer

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE."""

import torch
import torch.nn as nn
import torch.nn.functional as F


def warp(picture, flow):
    n, _, h, w = flow.shape
    x = torch.linspace(-1.0, 1.0, w, device=flow.device).view(1, 1, 1, w).expand(n, -1, h, -1)
    y = torch.linspace(-1.0, 1.0, h, device=flow.device).view(1, 1, h, 1).expand(n, -1, -1, w)
    go = torch.cat([flow[:, 0:1] / ((picture.shape[3] - 1.0) / 2.0), flow[:, 1:2] / ((picture.shape[2] - 1.0) / 2.0)], 1)
    return F.grid_sample(picture, (torch.cat([x, y], 1) + go).permute(0, 2, 3, 1), mode="bilinear", padding_mode="border", align_corners=True)


def conv(a, b):
    return nn.Sequential(nn.Conv2d(a, b, 3, 2, 1), nn.LeakyReLU(0.2, True))


class Head(nn.Module):
    def __init__(self):
        super().__init__()
        self.cnn0, self.cnn1, self.cnn2 = nn.Conv2d(3, 16, 3, 2, 1), nn.Conv2d(16, 16, 3, 1, 1), nn.Conv2d(16, 16, 3, 1, 1)
        self.cnn3, self.relu = nn.ConvTranspose2d(16, 4, 4, 2, 1), nn.LeakyReLU(0.2, True)

    def forward(self, x):
        return self.cnn3(self.relu(self.cnn2(self.relu(self.cnn1(self.relu(self.cnn0(x)))))))


class ResConv(nn.Module):
    def __init__(self, c):
        super().__init__()
        self.conv, self.beta, self.relu = nn.Conv2d(c, c, 3, 1, 1), nn.Parameter(torch.ones((1, c, 1, 1))), nn.LeakyReLU(0.2, True)

    def forward(self, x):
        return self.relu(self.conv(x) * self.beta + x)


class IFBlock(nn.Module):
    def __init__(self, planes, c):
        super().__init__()
        self.conv0 = nn.Sequential(conv(planes, c // 2), conv(c // 2, c))
        self.convblock = nn.Sequential(*[ResConv(c) for _ in range(8)])
        self.lastconv = nn.Sequential(nn.ConvTranspose2d(c, 4 * 13, 4, 2, 1), nn.PixelShuffle(2))

    def forward(self, x, flow, scale):
        def sized(v, k):
            return F.interpolate(v, scale_factor=k, mode="bilinear", align_corners=False)
        x = sized(x, 1.0 / scale)
        if flow is not None:
            x = torch.cat((x, sized(flow, 1.0 / scale) * 1.0 / scale), 1)
        got = sized(self.lastconv(self.convblock(self.conv0(x))), scale)
        return got[:, :4] * scale, got[:, 4:5], got[:, 5:]


class IFNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.block0, self.block1, self.block2 = IFBlock(7 + 8, 192), IFBlock(8 + 4 + 8 + 8, 128), IFBlock(8 + 4 + 8 + 8, 96)
        self.block3, self.block4, self.encode = IFBlock(8 + 4 + 8 + 8, 64), IFBlock(8 + 4 + 8 + 8, 32), Head()

    def forward(self, a, b, t):
        """The picture at the share t of the way from a to b: 1 x 3 x h x w each, 0 to 1, sides that 64 divides."""
        when, fa, fb = a[:, :1] * 0 + t, self.encode(a), self.encode(b)
        flow, mask, feat = self.block0(torch.cat((a, b, fa, fb, when), 1), None, 16)
        wa, wb = warp(a, flow[:, :2]), warp(b, flow[:, 2:4])
        for block, scale in ((self.block1, 8), (self.block2, 4), (self.block3, 2), (self.block4, 1)):
            more, mask, feat = block(torch.cat((wa, wb, warp(fa, flow[:, :2]), warp(fb, flow[:, 2:4]), when, mask, feat), 1), flow, scale)
            flow = flow + more
            wa, wb = warp(a, flow[:, :2]), warp(b, flow[:, 2:4])
        mask = torch.sigmoid(mask)
        return wa * mask + wb * (1 - mask)
