/*
 * pako zstream - ES6 module version
 * Based on pako 1.0.x
 */

export default class ZStream {
    constructor() {
        /* next input byte */
        this.input = null;
        /* number of bytes available at input */
        this.next_in = 0;
        /* number of bytes available at input */
        this.avail_in = 0;
        /* total number of input bytes read so far */
        this.total_in = 0;
        /* next output byte should be put there */
        this.output = null;
        /* remaining free space at output */
        this.next_out = 0;
        /* remaining free space at output */
        this.avail_out = 0;
        /* total number of bytes output so far */
        this.total_out = 0;
        /* last error message, NULL if no error */
        this.msg = '';
        /* not visible by applications */
        this.state = null;
        /* best guess about the data type: binary or text */
        this.data_type = 2;
        /* adler32 value of the uncompressed data */
        this.adler = 0;
    }
}
