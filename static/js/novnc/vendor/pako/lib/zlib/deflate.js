/*
 * pako deflate - ES6 module version
 * Minimal implementation for noVNC
 */

import { Z_NO_FLUSH, Z_PARTIAL_FLUSH, Z_FULL_FLUSH, Z_FINISH, Z_BLOCK,
         Z_OK, Z_STREAM_END, Z_STREAM_ERROR, Z_BUF_ERROR,
         Z_DEFAULT_COMPRESSION, Z_FILTERED, Z_HUFFMAN_ONLY, Z_RLE, Z_FIXED,
         Z_DEFAULT_STRATEGY, Z_UNKNOWN, Z_DEFLATED } from './constants.js';

export { Z_NO_FLUSH, Z_PARTIAL_FLUSH, Z_FULL_FLUSH, Z_FINISH, Z_BLOCK };

const MAX_WBITS = 15;

function DeflateState() {
    this.strm = null;
    this.status = 0;
    this.pending_buf = null;
    this.pending_buf_size = 0;
    this.pending_out = 0;
    this.pending = 0;
    this.wrap = 0;
    this.gzhead = null;
    this.gzindex = 0;
    this.method = Z_DEFLATED;
    this.last_flush = -1;
    this.w_size = 0;
    this.w_bits = 0;
    this.w_mask = 0;
    this.window = null;
    this.window_size = 0;
    this.prev = null;
    this.head = null;
    this.ins_h = 0;
    this.hash_size = 0;
    this.hash_bits = 0;
    this.hash_mask = 0;
    this.hash_shift = 0;
    this.block_start = 0;
    this.match_length = 0;
    this.prev_match = 0;
    this.match_available = 0;
    this.strstart = 0;
    this.match_start = 0;
    this.lookahead = 0;
    this.prev_length = 0;
    this.max_chain_length = 0;
    this.max_lazy_match = 0;
    this.level = 0;
    this.strategy = 0;
    this.good_match = 0;
    this.nice_match = 0;
    this.dyn_ltree = new Uint16Array(573 * 2);
    this.dyn_dtree = new Uint16Array(61 * 2);
    this.bl_tree = new Uint16Array(39 * 2);
    this.l_desc = null;
    this.d_desc = null;
    this.bl_desc = null;
    this.bl_count = new Uint16Array(16);
    this.heap = new Uint16Array(573);
    this.heap_len = 0;
    this.heap_max = 0;
    this.depth = new Uint16Array(573);
    this.l_buf = 0;
    this.lit_bufsize = 0;
    this.last_lit = 0;
    this.d_buf = 0;
    this.opt_len = 0;
    this.static_len = 0;
    this.matches = 0;
    this.insert = 0;
    this.bi_buf = 0;
    this.bi_valid = 0;
}

function deflateResetKeep(strm) {
    if (!strm || !strm.state) {
        return Z_STREAM_ERROR;
    }
    strm.total_in = strm.total_out = 0;
    strm.msg = '';
    strm.data_type = Z_UNKNOWN;
    const s = strm.state;
    s.pending = 0;
    s.pending_out = 0;
    if (s.wrap < 0) {
        s.wrap = -s.wrap;
    }
    s.status = s.wrap ? 42 : 113;
    strm.adler = (s.wrap === 2) ? 0 : 1;
    s.last_flush = Z_NO_FLUSH;
    s.w_size = 1 << s.w_bits;
    s.w_mask = s.w_size - 1;
    s.hash_bits = 8 + 7;
    s.hash_size = 1 << s.hash_bits;
    s.hash_mask = s.hash_size - 1;
    s.hash_shift = ~~((s.hash_bits + 3 - 1) / 3);
    s.window = new Uint8Array(s.w_size * 2);
    s.head = new Uint16Array(s.hash_size);
    s.prev = new Uint16Array(s.w_size);
    s.lit_bufsize = 1 << (8 + 6);
    s.pending_buf_size = s.lit_bufsize * 4;
    s.pending_buf = new Uint8Array(s.pending_buf_size);
    s.d_buf = s.lit_bufsize;
    s.l_buf = (1 + 2) * s.lit_bufsize;
    s.level = 6;
    s.strategy = Z_DEFAULT_STRATEGY;
    s.method = Z_DEFLATED;
    s.block_start = 0;
    s.strstart = 0;
    s.lookahead = 0;
    s.insert = 0;
    s.match_length = s.prev_length = 3 - 1;
    s.match_available = 0;
    s.ins_h = 0;
    return Z_OK;
}

export function deflateInit(strm, windowBits) {
    if (!strm) {
        return Z_STREAM_ERROR;
    }
    strm.msg = '';
    const s = new DeflateState();
    strm.state = s;
    s.strm = strm;
    s.wrap = 1;
    if (windowBits < 0) {
        s.wrap = 0;
        windowBits = -windowBits;
    }
    if (windowBits < 8 || windowBits > 15) {
        strm.state = null;
        return Z_STREAM_ERROR;
    }
    s.w_bits = windowBits;
    return deflateResetKeep(strm);
}

function putShortMSB(s, b) {
    s.pending_buf[s.pending++] = (b >>> 8) & 0xff;
    s.pending_buf[s.pending++] = b & 0xff;
}

function flush_pending(strm) {
    const s = strm.state;
    let len = s.pending;
    if (len > strm.avail_out) {
        len = strm.avail_out;
    }
    if (len === 0) { return; }
    strm.output.set(s.pending_buf.subarray(s.pending_out, s.pending_out + len), strm.next_out);
    strm.next_out += len;
    s.pending_out += len;
    strm.total_out += len;
    strm.avail_out -= len;
    s.pending -= len;
    if (s.pending === 0) {
        s.pending_out = 0;
    }
}

function flush_block_only(s, last) {
    const stored_len = s.strstart - s.block_start;
    let max_blk = 65535;
    if (max_blk > s.pending_buf_size - 5) {
        max_blk = s.pending_buf_size - 5;
    }
    const len = stored_len > max_blk ? max_blk : stored_len;
    const buf = s.block_start;
    
    // Write stored block header
    s.pending_buf[s.pending++] = (last ? 1 : 0);
    s.pending_buf[s.pending++] = len & 0xff;
    s.pending_buf[s.pending++] = (len >> 8) & 0xff;
    s.pending_buf[s.pending++] = (~len) & 0xff;
    s.pending_buf[s.pending++] = ((~len) >> 8) & 0xff;
    
    // Copy data
    if (len > 0) {
        s.pending_buf.set(s.window.subarray(buf, buf + len), s.pending);
        s.pending += len;
    }
    s.block_start += len;
}

function fill_window(s) {
    const strm = s.strm;
    do {
        let more = s.window_size - s.lookahead - s.strstart;
        if (s.strstart >= s.w_size + s.w_size - 258) {
            s.window.set(s.window.subarray(s.w_size, s.w_size + s.w_size), 0);
            s.match_start -= s.w_size;
            s.strstart -= s.w_size;
            s.block_start -= s.w_size;
            let n = s.hash_size;
            let p = n;
            do {
                let m = s.head[--p];
                s.head[p] = (m >= s.w_size ? m - s.w_size : 0);
            } while (--n);
            n = s.w_size;
            p = n;
            do {
                let m = s.prev[--p];
                s.prev[p] = (m >= s.w_size ? m - s.w_size : 0);
            } while (--n);
            more += s.w_size;
        }
        if (strm.avail_in === 0) {
            break;
        }
        let len = strm.avail_in;
        if (len > more) {
            len = more;
        }
        if (len === 0) {
            break;
        }
        s.window.set(strm.input.subarray(strm.next_in, strm.next_in + len), s.strstart + s.lookahead);
        s.lookahead += len;
        strm.next_in += len;
        strm.avail_in -= len;
        strm.total_in += len;
    } while (s.lookahead < 258 && strm.avail_in !== 0);
}

function deflate_stored(s, flush) {
    let max_blk = 65535;
    if (max_blk > s.pending_buf_size - 5) {
        max_blk = s.pending_buf_size - 5;
    }
    for (;;) {
        if (s.lookahead <= 1) {
            fill_window(s);
            if (s.lookahead === 0 && flush === Z_NO_FLUSH) {
                return 1;
            }
            if (s.lookahead === 0) {
                break;
            }
        }
        s.strstart += s.lookahead;
        s.lookahead = 0;
        const max_start = s.block_start + max_blk;
        if (s.strstart === 0 || s.strstart >= max_start) {
            s.lookahead = s.strstart - max_start;
            s.strstart = max_start;
            flush_block_only(s, false);
            if (s.strm.avail_out === 0) {
                return 1;
            }
        }
        if (s.strstart - s.block_start >= s.w_size - 258) {
            flush_block_only(s, false);
            if (s.strm.avail_out === 0) {
                return 1;
            }
        }
    }
    s.insert = 0;
    if (flush === Z_FINISH) {
        flush_block_only(s, true);
        if (s.strm.avail_out === 0) {
            return 3;
        }
        return 4;
    }
    if (s.strstart > s.block_start) {
        flush_block_only(s, false);
        if (s.strm.avail_out === 0) {
            return 1;
        }
    }
    return 2;
}

export function deflate(strm, flush) {
    if (!strm || !strm.state || flush > Z_BLOCK || flush < 0) {
        return strm ? Z_STREAM_ERROR : Z_STREAM_ERROR;
    }
    const s = strm.state;
    if (!strm.output ||
        (!strm.input && strm.avail_in !== 0) ||
        (s.status === 666 && flush !== Z_FINISH)) {
        return Z_STREAM_ERROR;
    }
    if (strm.avail_out === 0) {
        return Z_BUF_ERROR;
    }
    s.strm = strm;
    const old_flush = s.last_flush;
    s.last_flush = flush;

    // Initialize window size
    if (s.window_size === 0) {
        s.window_size = s.w_size * 2;
    }

    // Write header if needed
    if (s.status === 42) {
        if (s.wrap === 1) {
            strm.adler = 1;
            s.pending_buf[s.pending++] = 0x78;
            s.pending_buf[s.pending++] = 0x01;
            s.status = 113;
        } else if (s.wrap === 0) {
            s.status = 113;
        }
    }

    if (s.pending !== 0) {
        flush_pending(strm);
        if (strm.avail_out === 0) {
            s.last_flush = -1;
            return Z_OK;
        }
    } else if (strm.avail_in === 0 && flush <= old_flush && flush !== Z_FINISH) {
        return Z_BUF_ERROR;
    }

    if (s.status === 666 && strm.avail_in !== 0) {
        return Z_BUF_ERROR;
    }

    if (strm.avail_in !== 0 || s.lookahead !== 0 ||
        (flush !== Z_NO_FLUSH && s.status !== 666)) {
        let bstate = deflate_stored(s, flush);
        if (bstate === 3 || bstate === 4) {
            s.status = 666;
        }
        if (bstate === 1 || bstate === 3) {
            if (strm.avail_out === 0) {
                s.last_flush = -1;
            }
            return Z_OK;
        }
        if (bstate === 2) {
            if (flush === Z_PARTIAL_FLUSH) {
                // bi_windup
            } else if (flush !== Z_BLOCK) {
                // _tr_stored_block with empty
            }
            flush_pending(strm);
            if (strm.avail_out === 0) {
                s.last_flush = -1;
                return Z_OK;
            }
        }
    }

    if (flush !== Z_FINISH) { return Z_OK; }
    if (s.wrap <= 0) { return Z_STREAM_END; }

    // Write trailer
    if (s.wrap === 1) {
        putShortMSB(s, strm.adler >>> 16);
        putShortMSB(s, strm.adler & 0xffff);
    }

    flush_pending(strm);
    if (s.wrap > 0) { s.wrap = -s.wrap; }
    return s.pending !== 0 ? Z_OK : Z_STREAM_END;
}
