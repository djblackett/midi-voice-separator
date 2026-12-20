//! Benchmark workloads: a DAW-like session of `tracks` tracks.
//!
//! Each track: stereo noise source -> gain -> one-pole -> compressor
//! (every 4th keyed from the previous track's source) -> [latent, every 3rd
//! track] -> group bus (8 tracks per group). Every track sends to one of two
//! aux buses; each aux has a feedback loop (FbDelay -> gain). Groups and aux
//! buses feed the master, which feeds a sink.

use crate::model::{Kind, NodeId, NodeInit, Op, Port};

pub struct Session {
    pub ops: Vec<Op>,
    pub track_gains: Vec<NodeId>,
    pub latents: Vec<NodeId>,
    pub next_id: NodeId,
    pub next_edge: u32,
    pub nodes: usize,
}

pub fn session(tracks: usize, fb_delay: u32) -> Session {
    let mut ops = Vec::new();
    let mut e = 1u32;
    let mut conn = |ops: &mut Vec<Op>, from: NodeId, to: NodeId, port: Port, gain: f32| {
        ops.push(Op::Connect { id: e, from, to, port, gain });
        e += 1;
    };
    let sink = 1000;
    let master = 1;
    ops.push(Op::AddNode { id: sink, init: NodeInit::new(Kind::Sink, 2) });
    ops.push(Op::AddNode { id: master, init: NodeInit::new(Kind::Bus, 2) });
    conn(&mut ops, master, sink, Port::Main, 1.0);
    let mut id: NodeId = 2000;
    let mut nid = || {
        id += 1;
        id
    };
    let mut aux = Vec::new();
    for _ in 0..2 {
        let a = nid();
        let fb = nid();
        let g = nid();
        ops.push(Op::AddNode { id: a, init: NodeInit::new(Kind::Bus, 2) });
        ops.push(Op::AddNode { id: fb, init: NodeInit::new(Kind::FbDelay, 2).delay(fb_delay, fb_delay.max(4096)) });
        ops.push(Op::AddNode { id: g, init: NodeInit::new(Kind::Gain, 2).params(&[0.4]) });
        conn(&mut ops, a, fb, Port::Main, 1.0);
        conn(&mut ops, fb, g, Port::Main, 1.0);
        conn(&mut ops, g, a, Port::Main, 1.0);
        conn(&mut ops, a, master, Port::Main, 0.5);
        aux.push(a);
    }
    let ngroups = tracks.div_ceil(8);
    let mut groups = Vec::new();
    for _ in 0..ngroups {
        let gb = nid();
        ops.push(Op::AddNode { id: gb, init: NodeInit::new(Kind::Bus, 2) });
        conn(&mut ops, gb, master, Port::Main, 1.0);
        groups.push(gb);
    }
    let mut track_gains = Vec::new();
    let mut latents = Vec::new();
    let mut prev_src = None;
    for t in 0..tracks {
        let src = nid();
        let g = nid();
        let lp = nid();
        let c = nid();
        ops.push(Op::AddNode { id: src, init: NodeInit::new(Kind::Noise { seed: t as u64 }, 2).params(&[0.3]) });
        ops.push(Op::AddNode { id: g, init: NodeInit::new(Kind::Gain, 2).params(&[0.8]) });
        ops.push(Op::AddNode { id: lp, init: NodeInit::new(Kind::OnePole, 2).params(&[0.2]) });
        ops.push(Op::AddNode { id: c, init: NodeInit::new(Kind::Compressor, 2) });
        conn(&mut ops, src, g, Port::Main, 1.0);
        conn(&mut ops, g, lp, Port::Main, 1.0);
        conn(&mut ops, lp, c, Port::Main, 1.0);
        if t % 4 == 3 {
            if let Some(p) = prev_src {
                conn(&mut ops, p, c, Port::Side, 1.0);
            }
        }
        let mut last = c;
        if t % 3 == 2 {
            let l = nid();
            ops.push(Op::AddNode { id: l, init: NodeInit::new(Kind::Latent, 2).latency(64 * (1 + (t as u32 % 5))) });
            conn(&mut ops, c, l, Port::Main, 1.0);
            last = l;
            latents.push(l);
        }
        conn(&mut ops, last, groups[t / 8], Port::Main, 0.7);
        conn(&mut ops, last, aux[t % 2], Port::Main, 0.2);
        track_gains.push(g);
        prev_src = Some(src);
    }
    let nodes = ops.iter().filter(|o| matches!(o, Op::AddNode { .. })).count();
    Session { ops, track_gains, latents, next_id: id + 1, next_edge: e, nodes }
}
