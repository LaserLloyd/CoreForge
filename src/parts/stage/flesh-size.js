  /* ---- Springs: what is drawn of a soft part keeps its size ----
     Based on: the space a surface sweeps (divergence theorem), held at naught by Newton steps, as in surfaces that keep their volume
     (Desbrun and others, 1999). Own code.
     Flesh cannot be squeezed: what a hand takes away in one place comes out in another. The blocks inside see to that, but the skin that
     is drawn is finer than they are, and it is pushed out of whatever is hard once more at the end. So what a part has lost by then is
     spread over all of it that is free, outwards from its middle. What touches something stays where it is.
       tri: three places for each face of the skin, as in any mesh. share(i, n): how much of place i belongs to part n
       keep(n, { who, much, clear, under, radius }): under is moved on. clear: how far each place of who is from what is hard, in metres;
         back: how much of its way the skin keeps each from going (flesh-skin.js), and axis: which way is out, so that it piles up there
     Counted is what each face has swept since it was drawn, so nothing has to be closed: a border that stays adds nothing, and what is
     worn over it and lies on it goes along. A face counts whole, also near the border where it has little of the part, and also the
     skin beside it that is drawn along (`along`, flesh-skin.js): only where parts meet do they divide it. Without tri only the blocks keep the size. */
  const SIZE_TURNS = 3, SIZE_CLEAR = .35, SIZE_MOST = .2, SIZE_PILES = 3;          // steps; in radii: so near to what is hard it gives no more; how far it may come out at once; so much more where the skin holds it back, straight out
  function sizeKept({ pos, tri, many, share, along = [] }) {
    const faces = floor(tri.length / 3);
    const parts = Array.from({ length: many }, (_, n) => {
      const list = [], much = [], goes = new Set(along[n] ? along[n].who : []);
      for (let f = 0; f < faces; f++) {
        let sum = 0, all = 0;
        for (let k = 0; k < 3; k++) for (let q = 0; q < many; q++) {
          const has = share(tri[f * 3 + k], q);
          all += has;
          if (q === n) sum += has;
        }
        const beside = !(all > 0) && goes.size && [0, 1, 2].some((k) => goes.has(tri[f * 3 + k]));
        if (!(sum > 0) && !beside) continue;
        list.push(tri[f * 3] * 3, tri[f * 3 + 1] * 3, tri[f * 3 + 2] * 3);
        much.push(beside ? 1 : sum / all);
      }
      return { list: Uint32Array.from(list), much: Float32Array.from(much) };
    });
    const way = new Float32Array(pos.length);
    /* The space swept by all faces, and how fast it grows along `way`. A face that moves evenly sweeps its mean way times its mean area. */
    function swept({ list, much }, under) {
      let all = 0, grows = 0, most = 0;
      for (let f = 0; f < much.length; f++) {
        const a = list[f * 3], b = list[f * 3 + 1], c = list[f * 3 + 2], s = much[f];
        const ux = under[b] - under[a], uy = under[b + 1] - under[a + 1], uz = under[b + 2] - under[a + 2], vx = under[c] - under[a], vy = under[c + 1] - under[a + 1], vz = under[c + 2] - under[a + 2];
        const px = pos[b] - pos[a], py = pos[b + 1] - pos[a + 1], pz = pos[b + 2] - pos[a + 2], qx = pos[c] - pos[a], qy = pos[c + 1] - pos[a + 1], qz = pos[c + 2] - pos[a + 2];
        /* Its area at t from drawn to now is P + t M + t² N. */
        const Px = py * qz - pz * qy, Py = pz * qx - px * qz, Pz = px * qy - py * qx, Nx = uy * vz - uz * vy, Ny = uz * vx - ux * vz, Nz = ux * vy - uy * vx;
        const Mx = py * vz - pz * vy + uy * qz - uz * qy, My = pz * vx - px * vz + uz * qx - ux * qz, Mz = px * vy - py * vx + ux * qy - uy * qx;
        all += s * ((under[a] + under[b] + under[c]) * (Px + Mx / 2 + Nx / 3) + (under[a + 1] + under[b + 1] + under[c + 1]) * (Py + My / 2 + Ny / 3) + (under[a + 2] + under[b + 2] + under[c + 2]) * (Pz + Mz / 2 + Nz / 3));
        const one = s * ((way[a] + way[b] + way[c]) * (Px + Mx + Nx) + (way[a + 1] + way[b + 1] + way[c + 1]) * (Py + My + Ny) + (way[a + 2] + way[b + 2] + way[c + 2]) * (Pz + Mz + Nz));
        grows += one;
        most += abs(one);
      }
      return [all / 6, grows / 6, most / 6];
    }
    return {
      keep(n, { who, much, clear, back, axis, under, radius }) {
        const mid = [0, 0, 0];
        let all = 0;
        for (let e = 0; e < who.length; e++) {
          for (let k = 0; k < 3; k++) mid[k] += much[e] * (pos[who[e] * 3 + k] + under[who[e] * 3 + k]);
          all += much[e];
        }
        if (!(all > 0)) return;
        for (let e = 0; e < who.length; e++) {
          const i = who[e] * 3, x = pos[i] + under[i] - mid[0] / all, y = pos[i + 1] + under[i + 1] - mid[1] / all, z = pos[i + 2] + under[i + 2] - mid[2] / all;
          const gives = much[e] * (clear ? smooth(clamp(clear[e] / (SIZE_CLEAR * radius))) : 1), k = gives / max(1e-9, sqrt(x * x + y * y + z * z)), piles = SIZE_PILES * back[e] * gives;
          way[i] = x * k + axis[0] * piles;
          way[i + 1] = y * k + axis[1] * piles;
          way[i + 2] = z * k + axis[2] * piles;
        }
        let gone = 0;
        for (let turn = 0; turn < SIZE_TURNS; turn++) {
          const [off, grows, most] = swept(parts[n], under);
          if (!(grows > .2 * most) || off === 0) break;
          const go = clamp(gone - off / grows, -SIZE_MOST * radius, SIZE_MOST * radius) - gone;
          gone += go;
          for (let e = 0; e < who.length; e++) for (let i = who[e] * 3, k = 0; k < 3; k++) under[i + k] += way[i + k] * go;
          if (abs(off) < 1e-5 * radius ** 3) break;
        }
        for (let e = 0; e < who.length; e++) way.fill(0, who[e] * 3, who[e] * 3 + 3);
      }
    };
  }
