"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports2, module2) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module2.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
      kListener: Symbol("kListener"),
      kStatusCode: Symbol("status-code"),
      kWebSocket: Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports2, module2) {
    "use strict";
    var { websocketMask, websocketUnmask } = require("http");
    var {
      types: { isAnyArrayBuffer }
    } = require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function concatSlow(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) {
        const buf = list[0];
        if (buf.length === buf.buffer.byteLength) return buf;
        const target2 = Buffer.allocUnsafeSlow(buf.length);
        target2.set(buf);
        return target2;
      }
      const target = Buffer.allocUnsafeSlow(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (isAnyArrayBuffer(data)) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module2.exports = {
      concat,
      concatSlow,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module2.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module2.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = require("bufferutil");
        module2.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module2.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports2, module2) {
    "use strict";
    var kDone = Symbol("kDone");
    var kRun = Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module2.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports2, module2) {
    "use strict";
    var zlib = require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = Symbol("permessage-deflate");
    var kTotalLength = Symbol("total-length");
    var kCallback = Symbol("callback");
    var kBuffers = Symbol("buffers");
    var kError = Symbol("error");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        const params = response[0];
        if (this._options.clientNoContextTakeover === false && params.client_no_context_takeover) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                if (!windowBitsRegex.test(value)) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = +value;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = +value;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const concat = fin ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module2.exports = PerMessageDeflate2;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports2, module2) {
    "use strict";
    var { isUtf8 } = require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module2.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module2.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = require("utf-8-validate");
        module2.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports2, module2) {
    "use strict";
    var { Writable } = require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
          cb();
          return;
        }
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) {
          const buf = this._buffers.shift();
          if (!this._fin && !this._compressed && this._state === GET_DATA && buf.length !== buf.buffer.byteLength) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(buf);
            return dst2;
          }
          return buf;
        }
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          if (!this._fin && !this._compressed && this._state === GET_DATA) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(new Uint8Array(buf.buffer, buf.byteOffset, n));
            return dst2;
          }
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        let dst;
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          dst = Buffer.allocUnsafeSlow(n);
        } else {
          dst = Buffer.allocUnsafe(n);
        }
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[0];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed2 = (buf[0] & 64) === 64;
        if (compressed2 && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed2) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed2;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed2) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module2.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports2, module2) {
    "use strict";
    var { Duplex } = require("stream");
    var { randomFillSync } = require("crypto");
    var {
      types: { isUint8Array }
    } = require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset - 4] = mask[0];
        target[offset - 3] = mask[1];
        target[offset - 2] = mask[2];
        target[offset - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module2.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports2, module2) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = Symbol("kCode");
    var kData = Symbol("kData");
    var kError = Symbol("kError");
    var kMessage = Symbol("kMessage");
    var kReason = Symbol("kReason");
    var kTarget = Symbol("kTarget");
    var kType = Symbol("kType");
    var kWasClean = Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module2.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module2.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var https = require("https");
    var http = require("http");
    var net = require("net");
    var querystring = require("querystring");
    var tls = require("tls");
    var { randomBytes, createHash } = require("crypto");
    var { Duplex, Readable } = require("stream");
    var { URL: URL2 } = require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module2.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL2) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL2(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL2(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes(16).toString("base64");
      const request = isSecure ? https.request : http.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("response", (res) => {
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL2(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
        websocket._closeMessage.set(reason);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports2, module2) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk, encoding, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module2.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module2.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports2, module2) {
    "use strict";
    var EventEmitter = require("events");
    var http = require("http");
    var { Duplex } = require("stream");
    var { createHash } = require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http.createServer((req, res) => {
            const body = http.STATUS_CODES[426];
            res.writeHead(426, {
              "Content-Length": body.length,
              "Content-Type": "text/plain"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server2 = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server2.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== "13" && version !== "8") {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module2.exports = WebSocketServer2;
    function addListeners(server2, map) {
      for (const event of Object.keys(map)) server2.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server2.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server2) {
      server2._state = CLOSED;
      server2.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server2, req, socket, code, message, headers) {
      if (server2.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server2.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// server/start.ts
var import_node_http = require("node:http");
var import_promises = require("node:fs/promises");
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
var import_node_zlib = require("node:zlib");

// src/combat/data.ts
var COMBO_TICKS = 120;
var DASH_COOLDOWN = 42;
var DUEL_RULES = {
  damageScale: 0.8,
  shatter: 0.35,
  discharge: 0.45,
  hurtDash: 4,
  downDash: 14,
  wakeGuard: 18,
  breakGuard: 42,
  perfectGuard: 16,
  perfectCooldown: 20
};
var BASE_STATS = {
  maxHp: 1200,
  maxMp: 180,
  atk: 100,
  def: 50,
  crit: 0.15,
  speed: 1,
  skills: { rise: 1, rush: 1, spin: 1, slam: 1, wave: 1, ultimate: 1 }
};
var HERO_MOTIONS = {
  idle: 72,
  run: 26,
  jump: 46,
  dash: 16,
  slash1: 20,
  slash2: 21,
  slash3: 31,
  aerial: 19,
  rise: 31,
  rush: 26,
  spin: 43,
  slam: 40,
  wave: 30,
  ultimate: 83,
  hurt: 12,
  down: 24,
  dead: 46
};
var SKILLS = {
  rise: { cooldown: 126, mp: 10, power: 1.65, hits: 1 },
  rush: { cooldown: 204, mp: 15, power: 2.16, hits: 3 },
  spin: { cooldown: 360, mp: 24, power: 2.94, hits: 6 },
  slam: { cooldown: 414, mp: 28, power: 3.25, hits: 1 },
  wave: { cooldown: 300, mp: 21, power: 2.52, hits: 1 },
  ultimate: { cooldown: 720, mp: 0, power: 7.7, hits: 9 }
};
var FROST_SKILLS = {
  rise: { cooldown: 102, mp: 9, power: 1.52, hits: 1 },
  rush: { cooldown: 174, mp: 14, power: 1.98, hits: 3 },
  spin: { cooldown: 294, mp: 22, power: 2.54, hits: 6 },
  slam: { cooldown: 360, mp: 26, power: 3.05, hits: 1 },
  wave: { cooldown: 240, mp: 17, power: 2.36, hits: 1 },
  ultimate: { cooldown: 660, mp: 0, power: 6.7, hits: 9 }
};
var FROST = { threshold: 4, window: 180, freeze: 24, shatter: 0.75 };
var THUNDER_SKILLS = {
  rise: { cooldown: 114, mp: 11, power: 1.56, hits: 1 },
  rush: { cooldown: 180, mp: 16, power: 2.25, hits: 3 },
  spin: { cooldown: 330, mp: 22, power: 2.65, hits: 6 },
  slam: { cooldown: 390, mp: 28, power: 3.05, hits: 1 },
  wave: { cooldown: 282, mp: 19, power: 2.12, hits: 1 },
  ultimate: { cooldown: 690, mp: 0, power: 7.2, hits: 9 }
};
var THUNDER = {
  threshold: 3,
  perfect: 2,
  bonus: 1.4,
  chain: [0.8, 0.6],
  range: 330,
  speed: 1.12,
  reach: 0.88,
  dashCooldown: 32
};
var ASTRAL = {
  range: 620,
  standOff: 500,
  riseRange: 430,
  riseRadius: 108,
  riseDepth: 72,
  rushRange: 310,
  spinRadius: 285,
  spinDepth: 108,
  slamRange: 520,
  slamRadius: 162,
  slamDepth: 86,
  waveRange: 1080,
  ultimateRange: 700,
  ultimateFocus: 300,
  refundTicks: 60,
  refundMp: 10,
  duelRefundTicks: 24,
  duelRefundMp: 5
};
var ASTRAL_MUZZLES = {
  slash1: { x: 73, z: 152 },
  slash2: { x: 97, z: 151 },
  slash3: { x: 104, z: 125 },
  aerial: { x: 88, z: 82 },
  wave: { x: 77, z: 139 }
};
var ASTRAL_SKILLS = {
  rise: { cooldown: 180, mp: 15, power: 1.82, hits: 1 },
  rush: { cooldown: 248, mp: 18, power: 1.95, hits: 3 },
  spin: { cooldown: 426, mp: 28, power: 3.12, hits: 6 },
  slam: { cooldown: 480, mp: 32, power: 3.55, hits: 1 },
  wave: { cooldown: 368, mp: 26, power: 2.76, hits: 1 },
  ultimate: { cooldown: 720, mp: 0, power: 7.8, hits: 9 }
};
var skillBooks = { wind: SKILLS, frost: FROST_SKILLS, thunder: THUNDER_SKILLS, astral: ASTRAL_SKILLS };
var skillsFor = (style = "wind") => skillBooks[style];
var dashCooldownFor = (style = "wind") => style === "thunder" ? THUNDER.dashCooldown : DASH_COOLDOWN;
var FOE_INFO = {
  grunt: { hp: 450, atk: 75, height: 140, speed: 3.6 },
  caster: { hp: 380, atk: 98, height: 165, speed: 2.9 },
  brute: { hp: 1320, atk: 150, height: 200, speed: 3.2 },
  boss: { hp: 7450, atk: 164, height: 275, speed: 4 }
};

// src/combat/astral.ts
var limit = (n, max) => Math.max(-max, Math.min(n, max));
var isAstralShot = (move) => Object.hasOwn(ASTRAL_MUZZLES, move);
var pierces = (move) => move === "slash3" || move === "wave";
var starPower = { slash1: 0.79, slash2: 0.93, slash3: 1.46, aerial: 1.17 };
var speed = { slash1: 27, slash2: 29, slash3: 24, aerial: 25, wave: 27 };
var radiusOf = (move) => move === "wave" ? 61 : move === "slash3" ? 45 : 32;
function astralAim(h, frame, inputX, targetId) {
  if (frame.opponent) return frame.opponent;
  const direction = Math.abs(inputX) > 0.25 ? inputX : h.dir;
  let best;
  let score2 = Infinity;
  for (const foe of frame.foes) {
    if (!foe.hp) continue;
    if (foe.id === targetId) return foe;
    const dx = foe.x - h.x;
    const cost = Math.abs(dx) + Math.abs(foe.y - h.y) * 2 + (dx * direction < 0 ? 55 : 0);
    if (cost < score2) {
      score2 = cost;
      best = foe;
    }
  }
  return best;
}
function approachShot(h, target) {
  if (!target) return;
  const dx = target.x - h.x;
  const dy = target.y - h.y;
  const flight = Math.max(0, Math.abs(dx) - ASTRAL_MUZZLES.slash1.x - radiusOf("slash1"));
  const lane = Math.min(88, 40 + flight * 0.1);
  if (Math.abs(dx) <= ASTRAL.range && Math.abs(dy) <= lane) return;
  const x = Math.abs(dx) > ASTRAL.standOff ? Math.sign(dx) : 0;
  const y = Math.abs(dy) > 18 ? Math.sign(dy) : 0;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}
var AstralCast = class {
  constructor(move, h, target, bounds, inputY) {
    this.move = move;
    if (target) this.target = { x: target.x, y: target.y, z: target.z ?? 0 };
    if (move === "rise" || move === "slam") {
      const reach = move === "rise" ? ASTRAL.riseRange : ASTRAL.slamRange;
      const depth = move === "rise" ? 85 : 108;
      const dx = target ? limit(target.x - h.x, reach) : h.dir * reach * 0.5;
      const dy = target ? limit(target.y - h.y, depth) : inputY * depth;
      const left = bounds.duelBounds?.left ?? 0;
      const right = bounds.duelBounds?.right ?? bounds.width;
      this.focus = {
        x: Math.max(left, Math.min(right, h.x + dx)),
        y: Math.max(bounds.minY, Math.min(bounds.maxY, h.y + dy)),
        z: 0
      };
    }
    if (move === "rush") h.invulnerable = Math.max(h.invulnerable, bounds.duelBounds ? 8 : 11);
  }
  target;
  focus;
  origin(h) {
    if (!isAstralShot(this.move)) return this.focus;
    const offset = ASTRAL_MUZZLES[this.move];
    return { x: h.x + h.dir * offset.x, y: h.y, z: h.z + offset.z };
  }
  travel(h, t, pace, x, y, held) {
    const target = this.target;
    h.vx = h.vy = 0;
    if (this.move === "rush") {
      const amount = t < 6 ? 0.66 / 6 : t < 11 ? 0.24 / 5 : t < 16 ? 0.1 / 5 : 0;
      h.vx = h.dir * ASTRAL.rushRange * amount;
      h.vy = t < 6 ? target ? limit(target.y - h.y, 12) : y * 12 : 0;
    } else if (this.move === "spin") {
      h.vx = x * pace * 0.42;
      h.vy = y * pace * 0.34;
    } else if (isAstralShot(this.move) && this.move !== "wave") {
      h.vx = x * pace * 0.62;
      h.vy = y * pace * 0.53;
      if (target) {
        const far = (target.x - h.x) * h.dir - ASTRAL.standOff;
        if (!x && held && far > 0) h.vx = h.dir * Math.min(far, pace * 0.65);
        if (!y) h.vy = limit(target.y - h.y, pace * 0.48);
      }
      if (this.move === "aerial" && t === 6 && h.z > 0) h.vz = Math.min(h.vz, -8);
    }
  }
  /** Rise into the chant and descend only after the phoenix's last pass. */
  hover(h, t, startZ) {
    const progress2 = t <= 17 ? t / 17 : t <= 65 ? 1 : Math.max(0, (78 - t) / 13);
    const eased = progress2 * progress2 * (3 - 2 * progress2);
    h.z = (t <= 17 ? startZ * (1 - eased) : 0) + 83 * eased;
    h.vz = 0;
    return t === 78;
  }
};
function starFlight(h, move, origin, target) {
  const comet = move === "wave";
  const range = comet ? ASTRAL.waveRange : ASTRAL.range;
  const travel = range - ASTRAL_MUZZLES[move].x - radiusOf(move);
  const distance = target ? Math.max(70, (target.x - origin.x) * h.dir) : travel;
  const elevation = Math.min(168, 88 + (target?.z ?? 0));
  const slope = move === "aerial" ? (elevation - origin.z) / distance : 0;
  const horizontal = speed[move] / Math.sqrt(1 + slope * slope);
  const lifetime = Math.ceil(travel / horizontal);
  const velocity = travel / lifetime;
  const ticks = distance / velocity;
  const vz = move === "aerial" ? velocity * slope : limit((elevation - origin.z) / ticks, 13);
  const life = move === "aerial" && vz < 0 ? Math.min(lifetime, Math.ceil((origin.z - 20) / -vz)) : lifetime;
  return {
    ...origin,
    move,
    dir: h.dir,
    sourceId: h.id,
    kind: comet ? "comet" : "star",
    vx: h.dir * velocity,
    vy: target ? limit((target.y - origin.y) / ticks, 3.8) : 0,
    vz,
    life
  };
}
function flyStar(shot) {
  shot.x += shot.vx;
  shot.y += shot.vy;
  shot.z += shot.vz ?? 0;
  const floor = shot.move === "aerial" ? 16 : 64;
  if (shot.z < floor || shot.z > 170 && (shot.vz ?? 0) > 0) {
    shot.z = Math.min(170, Math.max(floor, shot.z));
    shot.vz = 0;
  }
}
function astralOverlaps(move, origin, target, trail) {
  const dx = (target.x - origin.x) * origin.dir;
  const dy = Math.abs(target.y - origin.y);
  const dz = target.z - origin.z;
  if (isAstralShot(move)) {
    const radius2 = radiusOf(move);
    const lane = move === "wave" ? 64 : move === "slash3" ? 46 : 36;
    if (dx < -(trail ?? radius2) || dx > radius2 + 1e-7 || dy > lane) return false;
    const height2 = target.kind && target.kind !== "hero" ? FOE_INFO[target.kind].height : 194;
    const reachDown = trail && move === "aerial" ? 125 : 24;
    return dz <= radius2 * 0.56 && -dz <= height2 + reachDown;
  }
  if (move === "rush") return dx >= -(trail ?? 48) && dx <= 131 && dy <= 64 && dz <= 136;
  if (move === "ultimate") return dx >= -150 && dx <= ASTRAL.ultimateRange && dy <= 174;
  const radius = move === "rise" ? ASTRAL.riseRadius : move === "slam" ? ASTRAL.slamRadius : ASTRAL.spinRadius;
  const depth = move === "rise" ? ASTRAL.riseDepth : move === "slam" ? ASTRAL.slamDepth : ASTRAL.spinDepth;
  const height = move === "rise" ? 240 : move === "slam" ? 178 : 128;
  return dz <= height && (dx / radius) ** 2 + (dy / depth) ** 2 <= 1;
}

// src/combat/moves.ts
var isSkill = (m) => Object.hasOwn(SKILLS, m);
var isMove = (m) => Object.hasOwn(MOVES, m);
var technique = (frames, cancel, forward, back, depth, power, push, lift, stop) => ({ frames, cancel, forward, back, depth, power, push, lift, stop });
var MOVES = {
  slash1: technique([5], 13, 172, 32, 49, 1, 2, 0, 2),
  slash2: technique([5], 14, 183, 45, 53, 1.2, 3.4, 0, 2),
  slash3: technique([8], 23, 213, 61, 61, 1.7, 7, 9, 4),
  aerial: technique([4], 11, 188, 62, 61, 1.38, 5, 0, 3),
  rise: technique([7], 15, 185, 63, 62, SKILLS.rise.power, 3.2, 15, 4),
  rush: technique([5, 10, 15], 20, 153, 170, 59, SKILLS.rush.power / 3, 5, 7, 2),
  spin: technique([5, 11, 17, 23, 29, 35], 38, 204, 204, 87, SKILLS.spin.power / 6, 6, 8, 1),
  slam: technique([24], 33, 231, 231, 102, SKILLS.slam.power, 6, 11, 6),
  wave: technique([9], 20, 69, 69, 72, SKILLS.wave.power, 10, 5, 3),
  ultimate: technique([17, 22, 27, 32, 37, 42, 47, 52, 65], 83, 463, 463, 178, 0.65, 13, 14, 1)
};
function powerFor(style, move, final) {
  if (style === "astral" && !isSkill(move)) return starPower[move];
  if (!isSkill(move)) return MOVES[move].power * (style === "frost" ? 0.87 : 1);
  const skill = skillsFor(style)[move];
  if (move !== "ultimate") return skill.power / skill.hits;
  const pulse = style === "frost" ? 0.55 : MOVES.ultimate.power;
  return final ? skill.power - pulse * (skill.hits - 1) : pulse;
}
var clamp = (n, min, max) => Math.min(max, Math.max(min, n));
var facing = (dx, current) => dx < -1 ? -1 : dx > 1 ? 1 : current;
function aim(hero, foes, horizontal, reach, targetId) {
  let best;
  let score2 = Infinity;
  for (const foe of foes) {
    const dx = foe.x - hero.x;
    const dy = Math.abs(foe.y - hero.y);
    if (!foe.hp || Math.abs(dx) > reach || dy > 112 || Math.abs(horizontal) > 0.24 && dx * horizontal < -28)
      continue;
    if (foe.id === targetId) return foe;
    const penalty = dx * hero.dir < 0 ? 26 : 0;
    const cost = Math.abs(dx) + 2 * dy + penalty;
    if (cost < score2) {
      score2 = cost;
      best = foe;
    }
  }
  return best;
}
function overlaps(move, origin, foe, style, trail) {
  if (style === "astral") return astralOverlaps(move, origin, foe, trail);
  const { x, y, z, dir } = origin;
  const spec = MOVES[move];
  const melee = move !== "wave" && move !== "ultimate";
  const reach = style === "frost" ? 1.12 : style === "thunder" && melee ? THUNDER.reach : 1;
  const forward = spec.forward * reach;
  const back = trail ?? spec.back * reach;
  const depth = spec.depth * (style === "thunder" ? 1 : reach);
  const dx = (foe.x - x) * dir;
  const dy = Math.abs(foe.y - y);
  if (dx < -back || dx > forward || dy > depth) return false;
  const fraction = dx / (dx >= 0 ? forward : -back);
  if (fraction + dy / depth > 1.85) return false;
  if (move === "ultimate") return true;
  const undercut = move === "aerial" ? 103 : 56;
  if (!foe.kind || foe.kind === "hero") {
    const height = move === "rise" ? 225 : move === "slam" ? 158 : move === "wave" ? 50 : move === "slash3" ? 140 : 115;
    return foe.z - z <= height && z - foe.z <= 194 + undercut;
  }
  return foe.z - z <= (move === "rise" ? 245 : 195) && z - foe.z <= FOE_INFO[foe.kind].height + undercut;
}

// src/combat/shared.ts
var GRAVITY = 0.64;
var point = ({ id, kind, x, y, z, dir }) => ({ id, kind, x, y, z, dir });
var progress = (age, duration) => clamp(age / (duration - 1), 0, 1);
function bound(actor, room) {
  const inset = actor.kind === "boss" ? 83 : 54;
  const limits = actor.kind === "hero" ? room.duelBounds : void 0;
  actor.x = clamp(actor.x, limits?.left ?? inset, limits?.right ?? room.width - inset);
  actor.y = clamp(actor.y, room.minY, room.maxY);
}
function fall(actor, events) {
  if (actor.z <= 0 && actor.vz <= 0) return false;
  actor.z += actor.vz;
  actor.vz -= GRAVITY;
  if (actor.z > 0) return false;
  actor.z = actor.vz = 0;
  events.push({ type: "land", ...point(actor) });
  return true;
}
function action(events, actor, index = -1, final = true, focus) {
  const event = actor.kind === "hero" ? { ...point(actor), kind: actor.kind, motion: actor.motion } : { ...point(actor), kind: actor.kind, motion: actor.motion, attack: actor.attack ?? void 0 };
  const cast = focus ? { ...event, focus: { ...focus } } : event;
  if (index < 0) events.push({ ...cast, type: "action" });
  else events.push({ ...cast, type: "strike", index, final });
}

// src/combat/duel.ts
function arenaBounds(width, limits) {
  const left = clamp(limits?.left ?? 54, 0, width);
  const right = clamp(limits?.right ?? width - 54, 0, width);
  if (!(right > left)) throw new RangeError("Duel bounds must span a positive distance inside the room");
  return Object.freeze({ left, right });
}
var BREAK_PRESSURE = 36;
var aimPoint = ({ id, x, y }) => ({ id, x, y });
var canTurn = (h) => h.motion === "idle" || h.motion === "run" || h.motion === "jump";
var canCross = (h) => h.z > 30 || h.motion === "dash" || h.motion === "rush";
var DuelRules = class {
  constructor(fighters, bounds) {
    this.fighters = fighters;
    this.bounds = bounds;
    const [a, b] = fighters;
    this.firstOnLeft = a.hero.x <= b.hero.x;
    a.hero.dir = this.firstOnLeft ? 1 : -1;
    b.hero.dir = a.hero.dir === 1 ? -1 : 1;
  }
  combos = [0, 0];
  comboTime = [0, 0];
  marks = [0, 0];
  damage = [0, 0];
  stop = 0;
  perfectDodges = 0;
  markExpiry = [0, 0];
  pressure = [0, 0];
  lastStagger = [-Infinity, -Infinity];
  strikes = [];
  tick = 0;
  firstOnLeft;
  get ended() {
    return this.fighters.some((f) => !f.hero.hp);
  }
  advance(frame) {
    this.tick = frame.tick;
    this.stop = 0;
    this.strikes.length = 0;
    if (this.ended) {
      for (const fighter of this.fighters) {
        fighter.releaseInput();
        fighter.advance({ ...frame, afterKO: true });
      }
      return;
    }
    for (let i = 0; i < 2; i++) {
      if (this.comboTime[i] > 0 && --this.comboTime[i] === 0) this.combos[i] = 0;
      if (this.tick >= this.markExpiry[i]) this.marks[i] = 0;
      if (this.tick - this.lastStagger[i] > 48) this.pressure[i] = 0;
    }
    const [a, b] = this.fighters;
    const startA = aimPoint(a.hero);
    const startB = aimPoint(b.hero);
    const first = a.advance({ ...frame, opponent: startB });
    const second = b.advance({ ...frame, opponent: startA });
    if (startA.x !== startB.x) this.firstOnLeft = startA.x < startB.x;
    this.separate(a.hero, b.hero);
    if (canTurn(a.hero)) a.hero.dir = facing(b.hero.x - a.hero.x, a.hero.dir);
    if (canTurn(b.hero)) b.hero.dir = facing(a.hero.x - b.hero.x, b.hero.dir);
    return [first, second];
  }
  /** Keep feet apart on the same lane, leaving jumps and cross-ups free. */
  separate(a, b) {
    if (canCross(a) || canCross(b)) return;
    const { left, right } = this.bounds;
    const gap = Math.min(right - left, 68 * (1 - ((a.y - b.y) / 44) ** 2));
    if (gap <= Math.abs(a.x - b.x)) return;
    const middle = clamp((a.x + b.x) / 2, left + gap / 2, right - gap / 2);
    const sign = this.firstOnLeft ? 1 : -1;
    a.x = clamp(middle - sign * gap / 2, left, right);
    b.x = clamp(middle + sign * gap / 2, left, right);
  }
  contact(fighter, move, final, origin, events, trail, touched) {
    const from = fighter === this.fighters[0] ? 0 : 1;
    const to = 1 - from;
    const target = this.fighters[to];
    if (touched?.has(target.hero.id)) return;
    const result = target.defend((pos) => overlaps(move, origin, pos, fighter.hero.style, trail), events);
    if (result === "miss") return;
    touched?.add(target.hero.id);
    if (result === "perfect") {
      this.perfectDodges++;
      this.stop = Math.max(this.stop, 4);
    }
    if (result !== "open") return;
    const dir = move === "spin" || move === "slam" || move === "ultimate" ? facing(target.hero.x - origin.x, origin.dir) : origin.dir;
    this.strikes.push({ from, to, move, final, dir });
  }
  resolve(events, random) {
    if (!this.strikes.length) return;
    for (const strike of this.strikes) {
      const { from, to, move } = strike;
      if (!this.fighters[to].hero.armor) this.comboTime[to] = this.combos[to] = 0;
      strike.charge = this.fighters[from].thunderContact(move, false)?.charge;
      strike.reflux = this.fighters[from].reflux(move);
    }
    const roll = random();
    const variance = 0.95 + random() * 0.1;
    for (const strike of this.strikes) this.hit(strike, events, roll, variance);
  }
  hit(strike, events, roll, variance) {
    const { from, to, move, final, dir, charge } = strike;
    const { hero: h, stats: stats2 } = this.fighters[from];
    const defender = this.fighters[to];
    const target = defender.hero;
    if (!target.hp) return;
    const spec = MOVES[move];
    const skill = isSkill(move);
    const level = skill ? stats2.skills[move] : 1;
    const crit = roll < stats2.crit;
    let shatter = false;
    if (h.style === "frost") {
      if (!this.marks[to]) this.markExpiry[to] = this.tick + FROST.window;
      if (++this.marks[to] === FROST.threshold) {
        this.marks[to] = 0;
        shatter = true;
      }
    }
    const power = powerFor(h.style, move, final) * (1 + 0.1 * (level - 1));
    const bonus = shatter ? DUEL_RULES.shatter : charge === 0 ? DUEL_RULES.discharge : 0;
    const base = stats2.atk * (power * variance * (crit ? 1.65 : 1) + bonus);
    const mitigation = 200 / (200 + defender.stats.def) * (target.armor ? 0.55 : 1);
    const damage = Math.max(1, Math.round(base * mitigation * DUEL_RULES.damageScale));
    this.damage[from] += Math.min(target.hp, damage);
    target.hp = Math.max(0, target.hp - damage);
    const kill = target.hp === 0;
    const armor = target.armor && !kill;
    const combo = ++this.combos[from];
    this.comboTime[from] = COMBO_TICKS;
    if (move !== "ultimate") {
      h.rage = Math.min(100, h.rage + (!skill ? 5 : spec.frames.length > 1 ? 2 : 4));
      if (!skill) h.mp = Math.min(h.maxMp, h.mp + 3);
    }
    target.rage = Math.min(100, target.rage + (spec.frames.length > 1 ? 2 : 4));
    const launch = !armor && this.react(strike);
    const impact = {
      type: "hit",
      ...point(target),
      z: target.z + 91,
      sourceId: h.id,
      move,
      dir,
      damage,
      crit,
      kill,
      launch,
      armor,
      combo
    };
    if (shatter) impact.shatter = true;
    if (strike.reflux) impact.reflux = true;
    if (charge !== void 0) impact.charge = charge;
    if (charge === 0) {
      impact.arc = 1;
      impact.arcFrom = { x: h.x + h.dir * 32, y: h.y, z: h.z + 96 };
    }
    events.push(impact);
    this.stop = Math.max(this.stop, spec.stop + Number(crit) + (charge === 0 || shatter ? 2 : 0));
    if (kill || move === "ultimate" && final) this.stop = Math.max(this.stop, 8);
    if (kill) {
      this.marks[to] = 0;
      target.invulnerable = 0;
      events.push({ type: "death", ...point(target), sourceId: h.id });
    }
  }
  react({ from, to, move, final, dir }) {
    const h = this.fighters[from].hero;
    const defender = this.fighters[to];
    const target = defender.hero;
    const spec = MOVES[move];
    this.pressure[to] += isSkill(move) ? 18 / spec.frames.length : 9;
    this.lastStagger[to] = this.tick;
    const juggle = target.motion === "down";
    const escape = juggle || this.pressure[to] >= BREAK_PRESSURE;
    if (escape) {
      this.pressure[to] = 0;
      target.invulnerable = Math.max(target.invulnerable, DUEL_RULES.breakGuard);
    }
    const down = escape || final && spec.lift > 0;
    let vx = dir * (final ? spec.push * 2.5 : 0);
    let vy = 0;
    if (escape) vx = dir * Math.max(17, Math.abs(vx));
    else if (!final && move === "rush") vx = dir * 15;
    else if (!final && (move === "spin" || move === "ultimate")) {
      const offset = h.style === "astral" && move === "ultimate" ? h.dir * ASTRAL.ultimateFocus : dir * 74;
      vx = clamp((h.x + offset - target.x) * 0.16, -18, 18);
      vy = (h.y - target.y) * 0.16;
    }
    const lift = down ? Math.max(6, Math.min(spec.lift * 0.84, 11)) : 0;
    const vz = juggle ? Math.min(-3, target.vz) : lift || Math.min(2, target.vz);
    const hurt = h.style === "astral" && move === "slash1" ? 8 : h.style === "astral" && move === "slash2" ? 9 : void 0;
    defender.react(down, vx, vy, vz, hurt);
    return down;
  }
};

// src/combat/fighter.ts
var skills = ["ultimate", "rise", "rush", "spin", "slam", "wave"];
var buttons = ["dash", ...skills, "jump", "attack"];
function stats(base, patch) {
  const next = { ...base, ...patch, skills: { ...base.skills, ...patch?.skills } };
  next.maxHp = Math.max(1, Math.round(next.maxHp));
  next.maxMp = Math.max(0, Math.round(next.maxMp));
  next.atk = Math.max(1, next.atk);
  next.def = Math.max(0, next.def);
  next.crit = clamp(next.crit, 0, 1);
  next.speed = clamp(next.speed, 0.2, 3);
  return next;
}
var Fighter = class {
  constructor(id, options, bounds) {
    this.bounds = bounds;
    this.stats = stats(BASE_STATS, options.stats);
    const { maxHp, maxMp } = this.stats;
    this.hero = {
      kind: "hero",
      id,
      style: options.style ?? "wind",
      x: options.x ?? 385,
      y: options.y ?? 594,
      z: 0,
      dir: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      motion: "idle",
      progress: 0,
      invulnerable: 0,
      armor: false,
      hp: clamp(options.hp ?? maxHp, 0, maxHp),
      maxHp,
      mp: clamp(options.mp ?? maxMp, 0, maxMp),
      maxMp,
      rage: clamp(options.rage ?? 30, 0, 100),
      charge: options.style === "thunder" ? clamp(Math.floor(options.charge ?? 0), 0, THUNDER.threshold) : 0,
      cooldowns: { rise: 0, rush: 0, spin: 0, slam: 0, wave: 0, ultimate: 0 },
      dashCooldown: 0
    };
    bound(this.hero, this.bounds);
    if (!this.hero.hp) this.hero.motion = "dead";
  }
  hero;
  stats;
  held = /* @__PURE__ */ new Set();
  pending = /* @__PURE__ */ new Map();
  dx = 0;
  dy = 0;
  targetId;
  heroAge = 0;
  hurtDuration = HERO_MOTIONS.hurt;
  stepX = 0;
  stepY = 0;
  startX = 0;
  startZ = 0;
  nextSlash = "slash1";
  chainUntil = 0;
  usedAerial = false;
  evade = null;
  evadeUntil = 0;
  thunderLanded = false;
  thunderTarget;
  spell;
  /** Equipment swaps preserve resource ratios and cannot resurrect a fallen hero. */
  setStats(patch) {
    const h = this.hero;
    this.stats = stats(this.stats, patch);
    const { maxHp, maxMp } = this.stats;
    if (h.hp && h.maxHp !== maxHp) h.hp = Math.max(1, Math.round(h.hp / h.maxHp * maxHp));
    if (h.maxMp !== maxMp) h.mp = h.maxMp ? h.mp / h.maxMp * maxMp : 0;
    h.maxHp = maxHp;
    h.maxMp = maxMp;
  }
  /** Return false when a potion would be wasted. */
  heal(hp, mp = 0) {
    const h = this.hero;
    if (!h.hp) return false;
    const { hp: oldHp, mp: oldMp } = h;
    h.hp = clamp(oldHp + hp, oldHp, h.maxHp);
    h.mp = clamp(oldMp + mp, oldMp, h.maxMp);
    return h.hp > oldHp || h.mp > oldMp;
  }
  revive() {
    const h = this.hero;
    if (h.hp) return false;
    h.hp = h.maxHp;
    h.mp = h.maxMp;
    h.z = h.vx = h.vy = h.vz = 0;
    h.invulnerable = 120;
    h.dashCooldown = this.chainUntil = 0;
    for (const key of skills) h.cooldowns[key] = 0;
    this.releaseInput();
    this.evade = null;
    this.usedAerial = false;
    this.pose("idle");
    return true;
  }
  /** Clear buffered buttons when the canvas loses focus or a menu takes control. */
  releaseInput() {
    this.dx = this.dy = 0;
    this.targetId = void 0;
    this.held.clear();
    this.pending.clear();
  }
  /**
   * Called once per group of connected hits. A piercing wave can arrive
   * during a later attack, so its own contact history travels with it.
   */
  thunderContact(move, waveLanded) {
    const h = this.hero;
    if (h.style !== "thunder" || !h.hp) return;
    if (move === "wave" ? waveLanded : this.thunderLanded) return;
    if (move !== "wave") this.thunderLanded = true;
    if (h.charge === THUNDER.threshold) {
      if (!isSkill(move)) return;
      h.charge = 0;
      return { charge: 0, target: move === "wave" ? void 0 : this.thunderTarget };
    }
    if (isSkill(move) || move === "slash3" || move === "aerial") {
      h.charge++;
      return { charge: h.charge };
    }
  }
  /** Reflux belongs to the heavy projectile, not the current animation.
   * Call once at the first successful contact, even when it pierces a group. */
  reflux(move) {
    const h = this.hero;
    if (h.style !== "astral" || move !== "slash3" || !h.hp) return false;
    const duel = this.bounds.duelBounds;
    const refund = duel ? ASTRAL.duelRefundTicks : ASTRAL.refundTicks;
    for (const key of skills) {
      if (key !== "ultimate") h.cooldowns[key] = Math.max(0, h.cooldowns[key] - refund);
    }
    h.mp = Math.min(h.maxMp, h.mp + (duel ? ASTRAL.duelRefundMp : ASTRAL.refundMp));
    return true;
  }
  read(input) {
    if (!this.hero.hp) return;
    const x = input.x ?? 0;
    const y = input.y ?? 0;
    const length = Math.max(1, Math.hypot(x, y));
    this.dx = x / length;
    this.dy = y / length;
    this.targetId = input.targetId;
    for (const key of buttons) {
      if (input[key]) {
        if (!this.held.has(key)) this.pending.set(key, key === "attack" ? 16 : 12);
        this.held.add(key);
      } else this.held.delete(key);
    }
  }
  legal(key) {
    const h = this.hero;
    const t = this.heroAge;
    const motion = h.motion;
    if (key === "jump" && h.z > 0) return false;
    if (key === "attack" && h.z > 0 && this.usedAerial) return false;
    switch (motion) {
      case "idle":
      case "run":
      case "jump":
        return true;
      case "hurt":
        return key === "dash" && t >= (this.bounds.duelBounds ? DUEL_RULES.hurtDash : 6);
      case "down":
        return key === "dash" && t >= (this.bounds.duelBounds ? DUEL_RULES.downDash : 14);
      case "dead":
      case "ultimate":
        return false;
      case "dash":
        return t >= 10 && key !== "dash";
      default: {
        const spec = MOVES[motion];
        if (key === "dash") return t >= spec.frames[0] + 1;
        if (key !== "attack" && key !== "jump" && (motion.startsWith("slash") || motion === "aerial")) {
          return t >= spec.frames[0] + 3;
        }
        return t >= spec.cancel;
      }
    }
  }
  choose(frame) {
    const h = this.hero;
    const info = skillsFor(h.style);
    for (const key of buttons) {
      const time = this.pending.get(key) ?? 0;
      if (!time && !(key === "attack" && this.held.has(key))) continue;
      if (key !== "attack" && key !== "jump") {
        const cooldown2 = key === "dash" ? h.dashCooldown : h.cooldowns[key];
        if (cooldown2 > 0 && cooldown2 < time) continue;
        const reason = cooldown2 > 0 ? "cooldown" : key === "ultimate" && h.rage < 100 ? "rage" : key !== "dash" && h.mp < info[key].mp ? "mp" : null;
        if (reason) {
          frame.events.push({ type: "denied", ...point(h), button: key, reason });
          this.pending.delete(key);
          continue;
        }
      }
      if (!this.legal(key)) continue;
      if (key === "attack" && h.style === "astral" && !h.z && !this.dx && !this.dy && this.held.has(key)) {
        const approach2 = approachShot(h, astralAim(h, frame, 0, this.targetId));
        if (approach2) {
          this.dx = approach2.x;
          this.dy = approach2.y;
          continue;
        }
      }
      this.pending.delete(key);
      const slash = frame.tick < this.chainUntil ? this.nextSlash : "slash1";
      this.begin(key === "attack" ? h.z > 0 ? "aerial" : slash : key, frame);
      break;
    }
    for (const [key, ticks] of this.pending) {
      if (ticks <= 1) this.pending.delete(key);
      else this.pending.set(key, ticks - 1);
    }
  }
  pose(motion) {
    this.spell = void 0;
    this.heroAge = 0;
    this.hero.motion = motion;
    this.hero.progress = 0;
    this.hero.armor = motion === "spin" || motion === "slam" || motion === "ultimate";
  }
  get duration() {
    const motion = this.hero.motion;
    return motion === "hurt" ? this.hurtDuration : HERO_MOTIONS[motion];
  }
  begin(motion, frame) {
    const h = this.hero;
    const { dx, dy } = this;
    this.pose(motion);
    this.startX = h.x;
    this.startZ = h.z;
    h.dir = facing(dx * 8, h.dir);
    this.stepX = this.stepY = 0;
    if (motion === "dash") {
      const length = Math.hypot(dx, dy);
      this.stepX = (length ? dx / length : h.dir) * 12.9;
      this.stepY = (length ? dy / length : 0) * 9.5;
      this.evade = point(h);
      this.evadeUntil = frame.tick + 9;
      h.dashCooldown = dashCooldownFor(h.style);
      h.invulnerable = Math.max(h.invulnerable, 15);
      h.vz = Math.min(h.vz, 1.5);
    } else if (motion === "jump") {
      h.vz = 14.4;
    } else {
      const reach = motion === "wave" ? 1020 : motion === "ultimate" ? 720 : motion === "rush" ? 470 : 340;
      const target = h.style === "astral" ? astralAim(h, frame, dx, this.targetId) : frame.opponent ?? aim(h, frame.foes, dx, reach, this.targetId);
      if (h.style === "thunder") {
        this.thunderLanded = false;
        this.thunderTarget = target?.id;
      }
      if (target && (frame.opponent || h.style === "astral" || Math.abs(dx) < 0.15)) {
        h.dir = facing(target.x - h.x, h.dir);
      }
      if (h.style === "astral") this.spell = new AstralCast(motion, h, target, this.bounds, dy);
      else {
        const distance = target ? (target.x - h.x) * h.dir : Infinity;
        const gap = target ? target.y - h.y : 0;
        let stride = 35 + Math.abs(dx) * 34;
        if (motion === "slash3" || motion === "rise" || motion === "aerial") stride += 28;
        if (motion === "slam") stride = 178;
        if (motion === "wave") stride = 10;
        if (motion === "ultimate") stride = target ? 208 : 0;
        const travel = motion === "slam" ? 24 : motion === "rush" ? 17 : MOVES[motion].frames[0];
        this.stepX = h.dir * clamp(distance - 84, 0, stride) / travel;
        if (motion === "rush") this.stepX = h.dir * 16.2;
        const assist = motion === "slam" || motion === "rush" ? 72 : 37;
        this.stepY = (target && dy * gap >= 0 ? clamp(gap * 0.69, -assist, assist) : dy * assist) / travel;
      }
      if (motion === "aerial") {
        this.usedAerial = true;
        h.vz = clamp(h.vz, -6, 3);
      }
      if (isSkill(motion)) {
        const info = skillsFor(h.style)[motion];
        h.cooldowns[motion] = info.cooldown;
        h.mp -= info.mp;
        if (motion === "ultimate") {
          h.rage = 0;
          h.invulnerable = Math.max(h.invulnerable, HERO_MOTIONS.ultimate);
        }
      } else if (motion !== "aerial") {
        this.nextSlash = motion === "slash1" ? "slash2" : motion === "slash2" ? "slash3" : "slash1";
        this.chainUntil = frame.tick + HERO_MOTIONS[motion] + 19;
      }
    }
    action(frame.events, h, -1, true, this.spell?.focus);
  }
  /** Resolve movement and button edges before either player applies damage. */
  advance(frame) {
    const h = this.hero;
    if (!h.hp) {
      fall(h, frame.events);
      h.progress = progress(++this.heroAge, HERO_MOTIONS.dead);
      return;
    }
    if (h.dashCooldown) h.dashCooldown--;
    if (h.invulnerable) h.invulnerable--;
    for (const key of skills) if (h.cooldowns[key]) h.cooldowns[key]--;
    h.mp = Math.min(h.maxMp, h.mp + 0.06);
    if (frame.tick > this.evadeUntil) this.evade = null;
    this.heroAge++;
    if (h.motion === "idle" || h.motion === "run") this.heroAge %= HERO_MOTIONS[h.motion];
    else if (this.heroAge >= this.duration && h.motion !== "jump" && !(frame.opponent && h.motion === "down" && h.z > 0)) {
      if (frame.opponent && h.motion === "down")
        h.invulnerable = Math.max(h.invulnerable, DUEL_RULES.wakeGuard);
      this.pose(h.z > 0 ? "jump" : "idle");
      if (h.z > 0) this.heroAge = Math.max(0, Math.round((14.4 - h.vz) / GRAVITY));
    }
    this.choose(frame);
    const t = this.heroAge;
    const speed2 = 7.25 * this.stats.speed * (h.style === "thunder" ? THUNDER.speed : 1);
    const motion = h.motion;
    if (motion === "down" || motion === "hurt") {
      h.vx *= 0.81;
      h.vy *= 0.81;
    } else if (motion === "dash") {
      const ease = 1.6 - 0.08 * t;
      h.vx = this.stepX * ease;
      h.vy = this.stepY * ease;
    } else if (this.spell) {
      this.spell.travel(h, t, speed2, this.dx, this.dy, this.held.has("attack"));
    } else if (isMove(motion)) {
      const travel = motion === "slam" ? 24 : motion === "rush" ? 17 : MOVES[motion].frames[0];
      h.vx = t < travel ? this.stepX : 0;
      h.vy = t < travel ? this.stepY : 0;
      if (motion === "spin") {
        h.vx = this.dx * speed2 * 0.52;
        h.vy = this.dy * speed2 * 0.4;
      }
      if (motion === "rise" && t === 7) h.vz = 7.2;
      if (motion === "aerial" && t === 6 && h.z > 0) h.vz = Math.min(h.vz, -9);
    } else {
      const air = motion === "jump";
      h.vx = speed2 * this.dx * (air ? 0.91 : 1);
      h.vy = speed2 * this.dy * (air ? 0.6 : 0.72);
      h.dir = frame.opponent ? facing(frame.opponent.x - h.x, h.dir) : facing(this.dx * 8, h.dir);
      if (!air) {
        const next = this.dx || this.dy ? "run" : "idle";
        if (next !== motion) this.pose(next);
      }
    }
    h.x += h.vx;
    h.y += h.vy;
    bound(h, this.bounds);
    if (motion === "ultimate" && this.spell) {
      if (this.spell.hover(h, t, this.startZ)) {
        this.usedAerial = false;
        frame.events.push({ type: "land", ...point(h) });
      }
    } else if (motion === "slam" && t <= 24) {
      const p = t / 24;
      h.z = this.startZ * (1 - p) + 130 * 4 * p * (1 - p);
      h.vz = 0;
      if (t === 24) {
        this.usedAerial = false;
        frame.events.push({ type: "land", ...point(h) });
      }
    } else if (fall(h, frame.events)) {
      this.usedAerial = false;
      if (frame.opponent && motion === "down") {
        h.invulnerable = Math.max(h.invulnerable, DUEL_RULES.wakeGuard + Math.max(0, HERO_MOTIONS.down - t));
      }
    }
    if (motion === "jump" && h.z === 0) this.pose(h.vx || h.vy ? "run" : "idle");
    h.progress = progress(this.heroAge, this.duration);
    if (frame.afterKO || !isMove(motion)) return;
    const frames = MOVES[motion].frames;
    const index = frames.indexOf(t);
    if (index < 0) return;
    const final = index === frames.length - 1;
    const focus = this.spell?.origin(h);
    action(frame.events, h, index, final, focus);
    const trail = motion === "rush" ? Math.abs(h.x - this.startX) + 35 : void 0;
    return { move: motion, final, trail, focus, target: this.spell?.target };
  }
  /**
   * Test the actor and the dash's starting footprint. A perfect evade needs to
   * avoid a real attack, not just start a dash somewhere during a warning.
   */
  defend(contains, events) {
    const h = this.hero;
    const contact = contains(h);
    if (this.evade && (contact || contains(this.evade))) {
      this.evade = null;
      h.invulnerable = Math.max(h.invulnerable, this.bounds.duelBounds ? DUEL_RULES.perfectGuard : 22);
      h.dashCooldown = Math.min(h.dashCooldown, this.bounds.duelBounds ? DUEL_RULES.perfectCooldown : 12);
      h.rage = Math.min(100, h.rage + 18);
      h.mp = Math.min(h.maxMp, h.mp + 15);
      if (h.style === "thunder") h.charge = Math.min(THUNDER.threshold, h.charge + THUNDER.perfect);
      events.push({ type: "perfect", ...point(h) });
      return "perfect";
    }
    if (!contact) return "miss";
    return h.invulnerable ? "block" : "open";
  }
  /** Arena reactions are deferred until both players' contacts are known. */
  react(down, vx, vy, vz, hurtDuration = HERO_MOTIONS.hurt) {
    const h = this.hero;
    this.chainUntil = 0;
    this.hurtDuration = hurtDuration;
    h.vx = vx;
    h.vy = vy;
    h.vz = vz;
    this.pose(!h.hp ? "dead" : down ? "down" : "hurt");
    if (!h.hp) this.releaseInput();
  }
  receive(sourceId, move, damage, dir, contains, events) {
    const result = this.defend(contains, events);
    if (result !== "open") return result;
    const h = this.hero;
    const taken = Math.max(1, Math.round(damage * 200 / (200 + this.stats.def) * (h.armor ? 0.55 : 1)));
    h.hp = Math.max(0, h.hp - taken);
    const down = !h.armor && (move === "quake" || move === "smash" || move === "charge");
    events.push({
      type: "hit",
      ...point(h),
      z: h.z + 91,
      dir,
      sourceId,
      move,
      damage: taken,
      kill: !h.hp,
      crit: false,
      combo: 0,
      armor: h.armor,
      launch: down
    });
    h.invulnerable = down ? 51 : 36;
    h.rage = Math.min(100, h.rage + 7);
    if (h.armor && h.hp > 0) return "armor";
    this.react(down, dir * (down ? 11 : 8), 0, down ? 6.2 : Math.min(2, h.vz));
    if (!h.hp) events.push({ type: "death", ...point(h) });
    return down ? "down" : "hurt";
  }
};

// src/combat/foes.ts
function enemy(id, kind, x, y, hero, difficulty, options) {
  const info = FOE_INFO[kind];
  const scale = difficulty * (options.scale ?? 1);
  const hp = Math.max(1, Math.round(options.hp ?? info.hp * scale));
  return {
    id,
    kind,
    targetId: hero.id,
    marks: 0,
    frozen: 0,
    markExpiry: 0,
    x,
    y,
    z: 0,
    dir: facing(hero.x - x, -1),
    hp,
    maxHp: hp,
    atk: Math.max(1, Math.round(options.atk ?? info.atk * scale)),
    level: options.level ?? 1,
    progress: 0,
    phase: 1,
    invulnerable: 0,
    armor: kind === "boss",
    motion: "idle",
    attack: null,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    duration: 75,
    recovery: 15 + id * 7 % 16,
    approach: id * 37 % 47 - 23,
    pattern: 0,
    empowered: false,
    startX: x,
    startY: y,
    warnings: [],
    struck: /* @__PURE__ */ new Set()
  };
}
function chooseTarget(heroes, foe) {
  const [host, guest] = heroes;
  if (!guest?.hp) return host;
  if (!host.hp) return guest;
  const alternate = foe.kind === "boss" ? foe.pattern ?? 0 : 0;
  const preference = (foe.id + alternate) % 2 === 0 ? -1 : 0;
  const score2 = (hero) => Math.abs(foe.x - hero.x) + 1.6 * Math.abs(foe.y - hero.y) - (hero.id === preference ? 150 : 0) - (hero.id === foe.targetId ? 50 : 0);
  return score2(guest) < score2(host) ? guest : host;
}
function animate(foe, motion, duration) {
  foe.motion = motion;
  foe.age = 0;
  foe.duration = duration;
  foe.progress = 0;
  if (motion !== "windup" && motion !== "attack") {
    foe.attack = null;
    foe.armor = foe.kind === "boss";
    foe.warnings = [];
  }
}
var attack = (warning, active, duration, rest, range, lane, damage) => ({ warning, active, duration, rest, range, lane, damage });
var ATTACKS = {
  slash: attack(31, 5, 25, 42, 156, 39, 1),
  bolt: attack(43, 5, 28, 88, 610, 164, 1),
  smash: attack(48, 6, 35, 52, 166, 49, 1),
  cleave: attack(36, 6, 31, 23, 231, 58, 0.95),
  charge: attack(46, 7, 43, 29, 676, 48, 1.1),
  quake: attack(57, 7, 42, 29, 525, 212, 1.4),
  barrage: attack(42, 6, 32, 24, 739, 174, 0.83)
};
var phaseOne = ["charge", "cleave", "quake", "barrage", "cleave", "quake"];
var phaseTwo = ["barrage", "quake", "charge", "cleave", "barrage", "charge", "quake", "cleave"];
var seaOne = ["barrage", "quake", "cleave", "charge", "quake"];
var seaTwo = ["quake", "barrage", "charge", "barrage", "cleave", "charge"];
function chooseAttack(foe, distance, realm = "sky") {
  switch (foe.kind) {
    case "grunt":
      return "slash";
    case "caster":
      return "bolt";
    case "brute":
      return "smash";
    case "boss": {
      const sequence = realm === "sea" ? foe.phase === 2 ? seaTwo : seaOne : foe.phase === 2 ? phaseTwo : phaseOne;
      const next = sequence[foe.pattern % sequence.length];
      if (distance > 475 && next === "cleave") return "barrage";
      return next;
    }
  }
}
function approach(foe, hero, others, width, advance) {
  const dx = hero.x - foe.x;
  const dy = hero.y - foe.y;
  foe.dir = facing(dx, foe.dir);
  const ranged = foe.kind === "caster";
  const distance = ranged ? 361 : foe.kind === "boss" ? 148 : 100;
  const edge = foe.dir === 1 ? foe.x < 100 : foe.x > width - 100;
  const offset = advance ? foe.approach * 0.54 : foe.approach;
  let ax = (Math.abs(dx) - distance) * foe.dir;
  let ay = dy + offset;
  if (ax * foe.dir < 0 && (edge || !ranged && Math.abs(dx) > 42)) ax = 0;
  if (Math.abs(ax) < 12) ax = 0;
  if (Math.abs(ay) < 6) ay = 0;
  for (const other of others) {
    if (other === foe || !other.hp || other.z > 40) continue;
    const px = foe.x - other.x;
    const py = foe.y - other.y;
    if (Math.abs(px) > 82 || Math.abs(py) > 38) continue;
    const t = (1 - Math.abs(px) / 82) * (1 - Math.abs(py) / 38);
    ax += (Math.sign(px) || Math.sign(foe.id - other.id)) * 72 * t;
    ay += (Math.sign(py) || Math.sign(foe.id - other.id)) * 29 * t;
  }
  const speed2 = FOE_INFO[foe.kind].speed * (foe.phase === 2 ? 1.24 : 1) * (Math.abs(dx) > 720 ? 1.87 : 1);
  const rate = Math.min(1, speed2 / Math.max(15, Math.hypot(ax, ay * 1.4)));
  foe.vx = ax * rate;
  foe.vy = ay * rate;
  foe.x += foe.vx;
  foe.y += foe.vy;
  const motion = Math.abs(foe.vx) + Math.abs(foe.vy) > 0.35 ? "move" : "idle";
  if (foe.motion !== motion) animate(foe, motion, motion === "move" ? 34 : 75);
  else foe.age %= foe.duration;
}
function windup(foe, move, hero, room, nextId) {
  const { x, y } = foe;
  const { width, minY, maxY, realm } = room;
  const sea = realm === "sea";
  const dir = facing(hero.x - x, foe.dir);
  const spec = ATTACKS[move];
  const duration = spec.warning - (foe.phase === 2 ? 8 : 0);
  foe.startX = x;
  foe.startY = y;
  foe.vx = foe.vy = 0;
  foe.dir = dir;
  foe.pattern++;
  foe.empowered = foe.phase === 2;
  foe.struck.clear();
  foe.attack = move;
  foe.armor = foe.kind === "boss" || move === "smash";
  animate(foe, "windup", duration - spec.active);
  const shape = (shape2, cx, cy, x2, y2, rx, ry, delay = 0, attack2 = move) => {
    foe.warnings.push({
      id: nextId(),
      sourceId: foe.id,
      attack: attack2,
      shape: shape2,
      x: cx,
      y: cy,
      x2,
      y2,
      rx,
      ry,
      progress: 0,
      remaining: duration + delay,
      duration: duration + delay
    });
  };
  const line = (length, thickness) => {
    shape("line", x - dir * 32, y, clamp(x + dir * length, 30, width - 30), y, 0, thickness);
  };
  const area = (cx, cy, rx, ry, delay = 0) => {
    shape("ellipse", cx, cy, cx, cy, rx, ry, delay, delay ? "quake" : move);
  };
  const volley = (target, spread, delay = 0) => {
    const shotDir = facing(target.x - x, dir);
    const length = Math.max(Math.abs(target.x - x), 32);
    for (const delta of spread) {
      const slope = (target.y - y + delta) / length;
      const edgeY = slope > 0 ? maxY + 36 - y : y - minY + 36;
      const dx = Math.min(shotDir > 0 ? width - x : x, edgeY / Math.abs(slope), 812 / Math.hypot(1, slope));
      shape("line", x, y, x + shotDir * dx, y + slope * dx, 0, 24, delay);
    }
  };
  switch (move) {
    case "slash": {
      line(192, 47);
      if (sea) shape("line", x + dir * 57, y, clamp(x - dir * 119, 30, width - 30), y, 0, 44, 13);
      break;
    }
    case "cleave":
      line(285, 73);
      if (sea && foe.empowered) area(clamp(x - dir * 152, 42, width - 42), y, 156, 69, 16);
      break;
    case "charge":
      line(clamp(Math.abs(hero.x - x) + 217, 409, 797), 51);
      if (sea) area(x, y, 155, 68, 21);
      break;
    case "smash":
      area(x + dir * 108, y, 156, 77);
      if (sea) {
        const end = x + dir * 317;
        const echo = end >= 54 && end <= width - 54 ? end : x - dir * 173;
        area(clamp(echo, 54, width - 54), y, 130, 65, 16);
      }
      break;
    case "quake": {
      const cx = clamp(hero.x, 83, width - 83);
      area(cx, hero.y, 229, 98);
      if (sea || foe.empowered) {
        for (const side of [-1, 1]) {
          const px = cx + side * (sea ? 258 : 307);
          if (px > 12 && px < width - 12) area(px, hero.y, sea ? 111 : 129, 67, sea ? 12 : 18);
        }
      }
      if (sea && foe.empowered) {
        for (const side of [-1, 1]) {
          const px = cx + side * 467;
          if (px > 12 && px < width - 12) area(px, hero.y, 116, 58, 25);
        }
      }
      break;
    }
    case "bolt": {
      volley(hero, [0]);
      if (sea) volley(hero, [-58, 58], 10);
      break;
    }
    case "barrage": {
      if (sea) {
        const other = room.heroes.find((h) => h !== hero && h.hp) ?? hero;
        volley(hero, [-85, 0, 85]);
        volley(other, foe.empowered ? [-49, 0, 49] : [-43, 43], 15);
      } else {
        volley(hero, foe.empowered ? [-136, -68, 0, 68, 136] : [-84, 0, 84]);
      }
    }
  }
}
function inside(area, target) {
  if (target.z > (area.attack === "cleave" ? 143 : area.attack === "slash" ? 121 : 88)) return false;
  const dy = target.y - area.y;
  if (area.shape === "ellipse") return ((target.x - area.x) / area.rx) ** 2 + (dy / area.ry) ** 2 <= 1;
  return Math.abs(dy) <= area.ry && target.x >= Math.min(area.x, area.x2) && target.x <= Math.max(area.x, area.x2);
}

// src/combat/combat.ts
var impactHeight = (foe) => foe.z + FOE_INFO[foe.kind].height * 0.53;
var noDuel = Object.freeze([0, 0]);
var Combat = class {
  width;
  minY;
  maxY;
  hero;
  foes = [];
  telegraphs = [];
  projectiles = [];
  difficulty;
  realm;
  duel;
  duelBounds;
  arena;
  partner;
  heroes;
  fighters;
  tick = 0;
  hitstop = 0;
  combo = 0;
  comboTime = 0;
  maxCombo = 0;
  kills = 0;
  damageDealt = 0;
  damageTaken = 0;
  perfectDodges = 0;
  seed;
  serial = 0;
  // Continuous fire must not consume the low enemy IDs used by network targeting.
  starSerial = 65536;
  events = [];
  enemyTurn = 0;
  constructor(options = {}) {
    this.width = Math.max(360, options.width ?? 2020);
    this.minY = options.minY ?? 475;
    this.maxY = Math.max(this.minY, options.maxY ?? 682);
    this.difficulty = Math.max(0.01, options.difficulty ?? 1);
    this.seed = options.seed ?? 4807730;
    this.realm = options.realm ?? "sky";
    this.duel = options.duel ?? false;
    const limits = this.duelBounds = this.duel ? arenaBounds(this.width, options.duelBounds) : void 0;
    const bounds = { width: this.width, minY: this.minY, maxY: this.maxY, duelBounds: limits };
    const opening = limits ? (limits.right - limits.left) * 0.22 : 0;
    const host = new Fighter(
      0,
      limits ? { ...options, x: options.x ?? limits.left + opening } : options,
      bounds
    );
    this.hero = host.hero;
    this.fighters = [host];
    if (options.partner || limits) {
      const { x, y, style } = this.hero;
      const guest = new Fighter(
        -1,
        {
          style: style === "wind" ? "frost" : "wind",
          stats: limits ? options.stats : void 0,
          x: limits ? limits.right - opening : x > 172 ? x - 118 : x + 118,
          y: limits ? y : y < this.maxY - 45 ? y + 43 : y - 43,
          ...options.partner
        },
        bounds
      );
      this.partner = guest.hero;
      this.fighters.push(guest);
      if (limits) this.arena = new DuelRules([host, guest], limits);
    }
    this.heroes = this.fighters.map((f) => f.hero);
  }
  get cleared() {
    return this.duel ? !!this.hero.hp && !this.partner?.hp : !this.foes.some((foe) => foe.hp > 0);
  }
  get defeated() {
    return !this.hero.hp && (this.duel || !this.partner?.hp);
  }
  /** Duel HUD counters use seat order [hero, partner], not the signed IDs. */
  get duelCombos() {
    return this.arena?.combos ?? noDuel;
  }
  get duelComboTime() {
    return this.arena?.comboTime ?? noDuel;
  }
  /** Number of frost marks received by each fighter. */
  get duelMarks() {
    return this.arena?.marks ?? noDuel;
  }
  get stats() {
    return this.fighters[0].stats;
  }
  fighter(id) {
    return id === 0 ? this.fighters[0] : id === -1 ? this.fighters[1] : void 0;
  }
  statsFor(heroId = 0) {
    const fighter = this.fighter(heroId);
    if (!fighter) throw new RangeError("Unknown hero " + heroId);
    return fighter.stats;
  }
  spawn(kind, x, y, options = {}) {
    const id = ++this.serial;
    const target = chooseTarget(this.heroes, { id, x, y });
    const foe = enemy(id, kind, x, y, target, this.difficulty, options);
    bound(foe, this);
    this.foes.push(foe);
    return foe;
  }
  setStats(patch, heroId = 0) {
    this.fighter(heroId)?.setStats(patch);
  }
  heal(hp, mp = 0, heroId = 0) {
    return this.fighter(heroId)?.heal(hp, mp) ?? false;
  }
  revive(heroId = 0) {
    const wiped = this.defeated;
    if (!this.fighter(heroId)?.revive()) return false;
    if (wiped) this.hitstop = 0;
    return true;
  }
  releaseInput(heroId) {
    for (const fighter of this.fighters) {
      if (heroId === void 0 || fighter.hero.id === heroId) fighter.releaseInput();
    }
  }
  /**
   * Call exactly once per 1/60 s. Both controllers receive their button edges
   * even during hitstop, so a tap between two impact frames cannot disappear.
   */
  step(input = {}, partnerInput = {}) {
    this.events = [];
    this.fighters[0].read(input);
    this.fighters[1]?.read(partnerInput);
    if (this.hitstop > 0) {
      this.hitstop--;
      return this.events;
    }
    this.tick++;
    if (this.arena) {
      this.stepDuel(this.arena);
      return this.events;
    }
    if (this.comboTime > 0 && --this.comboTime === 0) this.combo = 0;
    for (const foe of this.foes) {
      if (foe.frozen) foe.frozen--;
      if (foe.marks && this.tick >= foe.markExpiry) foe.marks = 0;
    }
    const frame = { tick: this.tick, foes: this.foes, events: this.events };
    const host = this.fighters[0].advance(frame);
    const guest = this.fighters[1]?.advance(frame);
    if (this.defeated) return this.events;
    if (guest && this.tick % 2) this.swing(this.fighters[1], guest);
    if (host) this.swing(this.fighters[0], host);
    if (guest && !(this.tick % 2)) this.swing(this.fighters[1], guest);
    for (let i = 0; i < this.foes.length; i++) {
      const foe = this.foes[i];
      if (foe.motion === "dead" && foe.age >= foe.duration - 1) {
        this.foes.splice(i--, 1);
        continue;
      }
      if (!foe.frozen) this.opponent(foe);
      if (this.defeated) break;
    }
    if (!this.defeated) this.fly();
    this.telegraphs.length = 0;
    for (const foe of this.foes) {
      for (const warning of foe.warnings) if (warning.remaining > 0) this.telegraphs.push(warning);
    }
    return this.events;
  }
  stepDuel(arena) {
    const swings = arena.advance({ tick: this.tick, foes: this.foes, events: this.events });
    if (!swings) return;
    for (const [seat, swing] of swings.entries()) {
      if (swing) this.swing(this.fighters[seat], swing);
    }
    this.fly();
    arena.resolve(this.events, () => this.random());
    this.freeze(arena.stop);
    this.combo = arena.combos[0];
    this.comboTime = arena.comboTime[0];
    this.maxCombo = Math.max(this.maxCombo, ...arena.combos);
    this.damageDealt = arena.damage[0];
    this.damageTaken = arena.damage[1];
    this.perfectDodges = arena.perfectDodges;
    if (arena.ended) {
      this.kills = this.cleared ? 1 : 0;
      this.projectiles.length = 0;
      this.releaseInput();
    }
  }
  // Mulberry32. Separate from cosmetic randomness, reproducible even with seed = 0.
  random() {
    let n = this.seed = this.seed + 1831565813 | 0;
    n = Math.imul(n ^ n >>> 15, n | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  }
  freeze(ticks) {
    this.hitstop = Math.max(this.hitstop, ticks);
  }
  swing(fighter, { move, final, trail, focus, target }) {
    const h = fighter.hero;
    if (h.style === "astral" && focus && isAstralShot(move)) {
      this.projectiles.unshift({
        ...starFlight(h, move, focus, target),
        id: ++this.starSerial,
        progress: 0,
        age: -1,
        damage: 0,
        touched: /* @__PURE__ */ new Set()
      });
      return;
    }
    if (move === "wave") {
      this.projectile(h, "wave", h.dir * (h.style === "frost" ? 22 : 19), 0, 0);
      return;
    }
    this.connect(fighter, move, final, focus ? { ...focus, dir: h.dir } : h, trail);
  }
  /** Resolve a whole strike before the lightning seeks surviving targets. */
  connect(fighter, move, final, origin, trail, touched) {
    if (this.arena) {
      this.arena.contact(fighter, move, final, origin, this.events, trail, touched);
      return;
    }
    const targets = this.foes.filter(
      (foe) => foe.hp && !touched?.has(foe.id) && overlaps(move, origin, foe, fighter.hero.style, trail)
    );
    if (!targets.length) return;
    if (fighter.hero.style === "astral" && isAstralShot(move) && targets.length > 1) {
      targets.sort((a, b) => (a.x - b.x) * origin.dir);
      if (!pierces(move)) targets.length = 1;
    }
    const thunder = fighter.thunderContact(move, !!touched?.size);
    const reflux = !touched?.size && fighter.reflux(move);
    let primary = targets[0];
    if (thunder?.charge === 0 && targets.length > 1) {
      const distance = (f) => Math.abs(f.x - origin.x) + Math.abs(f.y - origin.y) * 1.6;
      primary = targets.find((foe) => foe.id === thunder.target) ?? targets.reduce((a, b) => distance(a) <= distance(b) ? a : b);
    }
    this.outgoing(fighter, primary, move, final, origin.dir, thunder?.charge, reflux);
    for (const foe of targets) {
      touched?.add(foe.id);
      if (foe !== primary) this.outgoing(fighter, foe, move, final, origin.dir);
    }
    if (thunder?.charge === 0) this.chain(fighter, primary, move);
  }
  /** Each arc is a separate hit, but a discharge can visit each enemy only once. */
  chain(fighter, from, move) {
    const seen = /* @__PURE__ */ new Set([from]);
    for (const arc of [2, 3]) {
      let next;
      let nearest = THUNDER.range;
      for (const foe of this.foes) {
        if (!foe.hp || seen.has(foe)) continue;
        const distance = Math.hypot(foe.x - from.x, (foe.y - from.y) * 1.5, foe.z - from.z);
        if (distance > nearest || next && distance === nearest) continue;
        nearest = distance;
        next = foe;
      }
      if (!next) break;
      const dir = facing(next.x - from.x, fighter.hero.dir);
      this.hurtFoe(fighter, next, move, false, dir, {
        damage: Math.max(1, Math.round(fighter.stats.atk * THUNDER.chain[arc - 2])),
        crit: false,
        arc,
        arcFrom: { x: from.x, y: from.y, z: impactHeight(from) }
      });
      seen.add(next);
      from = next;
    }
  }
  outgoing(fighter, foe, move, final, direction, charge, reflux) {
    const { hero: h, stats: stats2 } = fighter;
    const crit = this.random() < stats2.crit;
    const level = isSkill(move) ? stats2.skills[move] : 1;
    const power = powerFor(h.style, move, final);
    let shatter = false;
    if (h.style === "frost") {
      if (!foe.marks) foe.markExpiry = this.tick + FROST.window;
      if (++foe.marks >= FROST.threshold) {
        foe.marks = 0;
        shatter = true;
        if (foe.kind !== "boss") {
          foe.frozen = FROST.freeze;
          foe.armor = false;
        }
      }
    }
    const scale = (0.95 + this.random() * 0.1) * (crit ? 1.65 : 1) * (1 + Math.min(0.24, this.combo * 0.012)) * (1 + 0.1 * (level - 1));
    const bonus = stats2.atk * (shatter ? FROST.shatter : charge === 0 ? THUNDER.bonus : 0);
    const damage = Math.max(1, Math.round(stats2.atk * power * scale + bonus));
    const impact = { damage, crit };
    if (shatter) impact.shatter = true;
    if (reflux) impact.reflux = true;
    if (charge !== void 0) impact.charge = charge;
    if (charge === 0) {
      impact.arc = 1;
      impact.arcFrom = { x: h.x + h.dir * 32, y: h.y, z: h.z + 96 };
    }
    this.hurtFoe(fighter, foe, move, final, direction, impact);
  }
  hurtFoe(fighter, foe, move, final, direction, impact) {
    const h = fighter.hero;
    const { damage, crit, arc } = impact;
    const spec = MOVES[move];
    const direct = !arc || arc === 1;
    this.damageDealt += Math.min(foe.hp, damage);
    foe.hp = Math.max(0, foe.hp - damage);
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTime = COMBO_TICKS;
    if (direct && h.hp && move !== "ultimate") {
      const gain = !isSkill(move) ? 5 : spec.frames.length > 1 ? 2 : 4;
      h.rage = Math.min(100, h.rage + gain + (!foe.hp ? 5 : 0));
      if (!isSkill(move)) h.mp = Math.min(h.maxMp, h.mp + 3);
    }
    const armor = foe.armor && foe.hp > 0;
    const lift = final ? spec.lift : 0;
    const dir = direct && (move === "spin" || move === "slam" || move === "ultimate") ? facing(foe.x - h.x, direction) : direction;
    this.events.push({
      type: "hit",
      ...point(foe),
      z: impactHeight(foe),
      dir,
      sourceId: h.id,
      move,
      ...impact,
      kill: !foe.hp,
      launch: lift > 0 && !armor,
      armor,
      combo: this.combo
    });
    if (direct) this.freeze((move === "ultimate" && final ? 8 : spec.stop) + (crit ? 1 : 0) + (arc ? 2 : 0));
    if (foe.hp === 0) {
      animate(foe, "dead", 40);
      foe.armor = false;
      foe.frozen = foe.marks = 0;
      foe.vx = dir * (foe.kind === "boss" ? 1.5 : 6);
      foe.vz = foe.kind === "boss" ? 0 : 6;
      this.events.push({ type: "death", ...point(foe) });
      this.kills++;
      this.freeze(foe.kind === "boss" ? 14 : this.cleared ? 7 : 4);
      return;
    }
    const threshold = this.realm === "sea" ? 0.6 : 0.5;
    if (foe.kind === "boss" && foe.phase === 1 && foe.hp <= foe.maxHp * threshold) {
      foe.phase = 2;
      foe.pattern = foe.attack === (this.realm === "sea" ? "quake" : "barrage") ? 1 : 0;
      this.events.push({ type: "phase", ...point(foe), phase: 2 });
    }
    if (armor || !direct) return;
    foe.vx = dir * (final ? spec.push : 0);
    foe.vy = 0;
    if (!final && move === "rush") foe.vx = direction * 12;
    if (!final && (move === "spin" || move === "ultimate")) {
      const focus = h.style === "astral" && move === "ultimate" ? ASTRAL.ultimateFocus : 69;
      foe.vx = clamp((h.x + h.dir * focus - foe.x) * 0.12, -19, 19);
      foe.vy = (h.y - foe.y) * 0.12;
    }
    if (lift || foe.z > 0) {
      const ceiling = move === "rise" ? 181 : move === "spin" ? 73 : 129;
      const headroom = ceiling - foe.z;
      foe.vz = headroom > 0 ? Math.min(Math.sqrt(headroom * 2 * GRAVITY), lift || 5.4) : Math.min(foe.vz, -2);
      const v = foe.vz + GRAVITY / 2;
      const flight = (v + Math.sqrt(v * v + 2 * GRAVITY * foe.z)) / GRAVITY;
      animate(foe, "air", Math.max(2, Math.ceil(flight)));
    } else animate(foe, "hurt", 12);
  }
  /** Each hero must dodge independently, even in a shared area of effect. */
  incoming(sourceId, move, damage, direction, contains, touched) {
    let contact = false;
    for (const fighter of this.fighters) {
      const h = fighter.hero;
      if (!h.hp || touched?.has(h.id)) continue;
      const before = h.hp;
      const dir = typeof direction === "function" ? direction(h) : direction;
      const result = fighter.receive(sourceId, move, damage, dir, contains, this.events);
      if (result === "miss") continue;
      contact = true;
      touched?.add(h.id);
      if (result === "block") continue;
      if (result === "perfect") {
        this.freeze(4);
        this.perfectDodges++;
        continue;
      }
      this.damageTaken += before - h.hp;
      this.freeze(result === "down" ? 5 : 3);
      if (result !== "armor") this.comboTime = this.combo = 0;
    }
    return contact;
  }
  opponent(foe) {
    foe.age++;
    if (foe.recovery > 0) foe.recovery--;
    switch (foe.motion) {
      case "hurt":
      case "down":
      case "air":
      case "dead": {
        foe.x += foe.vx;
        foe.y += foe.vy;
        foe.vx *= 0.86;
        foe.vy *= 0.84;
        fall(foe, this.events);
        if (foe.motion === "air" && !foe.z) animate(foe, "down", 20);
        else if (foe.motion !== "dead" && foe.motion !== "air" && foe.age >= foe.duration) {
          animate(foe, "idle", 75);
        }
        break;
      }
      case "windup":
      case "attack":
        this.enemyAttack(foe);
        break;
      default: {
        const target = chooseTarget(this.heroes, foe);
        foe.targetId = target.id;
        const dx = Math.abs(foe.x - target.x);
        const dy = Math.abs(foe.y - target.y);
        const attack2 = chooseAttack(foe, dx, this.realm);
        const spec = ATTACKS[attack2];
        const ready = !foe.recovery && this.tick >= this.enemyTurn;
        if (ready && dx <= spec.range && dy <= spec.lane) {
          let active = 0;
          for (const other of this.foes) if (other.attack) active++;
          if (active < 2) {
            this.enemyTurn = this.tick + 17;
            windup(foe, attack2, target, this, () => ++this.serial);
            action(this.events, foe);
            break;
          }
        }
        approach(foe, target, this.foes, this.width, ready);
      }
    }
    bound(foe, this);
    foe.progress = progress(foe.age, foe.duration);
  }
  enemyAttack(foe) {
    const move = foe.attack;
    const spec = ATTACKS[move];
    const area = foe.warnings[0];
    for (const warning of foe.warnings) {
      warning.remaining = Math.max(0, warning.remaining - 1);
      warning.progress = 1 - warning.remaining / warning.duration;
    }
    if (foe.motion === "windup" && foe.age >= foe.duration) {
      animate(foe, "attack", spec.duration);
      action(this.events, foe);
    }
    if (move === "quake") {
      const p = clamp(1 - area.remaining / 26, 0, 1);
      foe.x = foe.startX + (area.x - foe.startX) * p;
      foe.y = foe.startY + (area.y - foe.startY) * p;
      foe.z = 135 * 4 * p * (1 - p);
    }
    if (foe.motion === "windup") return;
    const since = foe.age - spec.active;
    const dir = foe.dir;
    const damage = foe.atk * spec.damage;
    if (move === "slash" || move === "cleave") {
      const t = clamp(foe.age / (spec.active + 3), 0, 1);
      foe.x = foe.startX + dir * t * (move === "slash" ? 57 : 49);
      if (move === "slash") foe.z = 21 * 4 * t * (1 - t);
    }
    if (since >= 0) this.resolveAttack(foe, move, damage, since);
    if (move === "charge" && since >= 0 && since < 19) {
      const p = (since + 1) / 19;
      foe.x = foe.startX + (area.x2 - foe.startX) * p;
      this.incoming(
        foe.id,
        move,
        damage,
        dir,
        (target) => inside(area, target) && Math.abs(target.x - foe.x) <= 103,
        foe.struck
      );
    }
    if (foe.age >= foe.duration) {
      foe.recovery = spec.rest - (foe.phase === 2 ? 10 : 0);
      animate(foe, "idle", 75);
    }
  }
  /**
   * Every warning holds its own intended impact tick. Resolve a fan together
   * and independent delayed areas one by one, using the previewed geometry.
   */
  resolveAttack(foe, move, damage, since) {
    const { dir, warnings } = foe;
    const area = warnings[0];
    const timing = area.duration + since;
    const final = warnings[warnings.length - 1].duration === timing;
    if (move === "bolt" || move === "barrage") {
      const speed2 = move === "bolt" ? 8.6 : foe.empowered ? 12.1 : 10.8;
      let released = false;
      for (const line of warnings) {
        if (line.duration !== timing) continue;
        if (!released) action(this.events, foe, since ? 1 : 0, final);
        released = true;
        const dx = line.x2 - line.x;
        const dy = line.y2 - line.y;
        const k = speed2 / Math.hypot(dx, dy);
        this.projectile(foe, move, dx * k, dy * k, damage * (since ? 0.72 : 1));
      }
      return;
    }
    if (since === 0) {
      action(this.events, foe, 0, final);
      if (move === "charge") return;
      this.incoming(
        foe.id,
        move,
        damage,
        (h) => facing(h.x - foe.x, dir),
        (target) => inside(area, target)
      );
      if (this.realm === "sky") {
        if (move === "quake") {
          this.projectile(foe, "quake", -11, 0, damage * 0.62);
          this.projectile(foe, "quake", 11, 0, damage * 0.62);
        } else if (move === "cleave" && foe.empowered) {
          this.projectile(foe, "quake", dir * 14, 0, damage * 0.72);
        }
      }
      return;
    }
    for (let index = 1; index < warnings.length; index++) {
      const echo = warnings[index];
      if (echo.duration !== timing) continue;
      const facingDir = facing(echo.x2 - echo.x, dir);
      this.events.push({
        type: "strike",
        ...point(foe),
        kind: foe.kind,
        x: echo.x,
        y: echo.y,
        z: 0,
        dir: facingDir,
        attack: echo.attack,
        motion: "attack",
        index,
        final: index === warnings.length - 1
      });
      this.incoming(
        foe.id,
        echo.attack,
        damage * 0.72,
        (h) => facing(h.x - echo.x, facingDir),
        (target) => inside(echo, target)
      );
    }
  }
  projectile(owner, kind, vx, vy, damage) {
    const shot = {
      id: ++this.serial,
      sourceId: owner.id,
      kind,
      dir: vx < 0 ? -1 : 1,
      x: owner.x,
      y: owner.y,
      z: kind === "quake" ? 16 : kind === "wave" ? 62 : 76,
      vx,
      vy,
      progress: 0,
      age: 0,
      life: kind === "wave" ? 57 : Math.ceil(812 / Math.hypot(vx, vy)),
      damage,
      touched: /* @__PURE__ */ new Set()
    };
    if (owner.kind === "hero") this.projectiles.unshift(shot);
    else this.projectiles.push(shot);
  }
  fly() {
    for (let i = 0; i < this.projectiles.length; i++) {
      const shot = this.projectiles[i];
      if (shot.kind === "star" || shot.kind === "comet") {
        const owner = this.fighter(shot.sourceId);
        const move = shot.move;
        if (++shot.age > 0) flyStar(shot);
        shot.progress = shot.age / shot.life;
        const trail = shot.age === 0 ? ASTRAL_MUZZLES[move].x + 36 : void 0;
        this.connect(owner, move, true, shot, trail, shot.touched);
        const spent = shot.touched.size > 0 && (this.duel || !pierces(move));
        if (spent || shot.age >= shot.life || shot.x < (this.duelBounds?.left ?? 0) || shot.x > (this.duelBounds?.right ?? this.width) || shot.y < this.minY - 65 || shot.y > this.maxY + 65) {
          this.projectiles.splice(i--, 1);
        }
        continue;
      }
      shot.x += shot.vx;
      shot.y += shot.vy;
      shot.progress = ++shot.age / shot.life;
      let expired = false;
      if (shot.kind === "wave") {
        const owner = this.fighter(shot.sourceId);
        this.connect(owner, "wave", true, shot, void 0, shot.touched);
        if (this.duelBounds) {
          expired = shot.touched.size > 0 || shot.x < this.duelBounds.left || shot.x > this.duelBounds.right;
        }
      } else {
        expired = this.cleared || this.incoming(
          shot.sourceId,
          shot.kind,
          shot.damage,
          shot.dir,
          (target) => Math.abs(target.x - shot.x) < 36 && Math.abs(target.y - shot.y) < 25 && target.z < shot.z + 27
        );
      }
      if (expired || shot.age >= shot.life || shot.x < 0 || shot.x > this.width || shot.y < this.minY - 47 || shot.y > this.maxY + 47) {
        this.projectiles.splice(i--, 1);
      }
    }
  }
};

// src/party/coaching.ts
var basic = { title: "\u666E\u653B\u4E09\u8FDE", steps: ["slash1", "slash2", "slash3"] };
var lessons = {
  wind: [
    basic,
    { title: "\u75BE\u98CE\u6311\u7A7A", steps: ["rush", "spin", "rise"] },
    { title: "\u70EC\u5929\u5251\u821E", steps: ["wave", "rush", "rise", "spin", "ultimate"] }
  ],
  frost: [
    basic,
    { title: "\u7834\u51B0\u7A81\u88AD", steps: ["rush", "rise", "slam"] },
    { title: "\u51B0\u6708\u8FDE\u821E", steps: ["wave", "rush", "spin", "slam", "ultimate"] }
  ],
  thunder: [
    basic,
    { title: "\u805A\u96F7\u5D29\u62F3", steps: ["rush", "spin", "slam"] },
    { title: "\u96F7\u72EE\u8FFD\u51FB", steps: ["rush", "spin", "rise", "slam", "ultimate"] }
  ],
  astral: [
    basic,
    { title: "\u661F\u706B\u8FFD\u51FB", steps: ["rise", "slam", "wave"] },
    { title: "\u51E4\u821E\u6D41\u661F", steps: ["wave", "rush", "spin", "rise", "ultimate"] }
  ]
};
var Coach = class {
  index = -1;
  progress = 0;
  failed = false;
  courses;
  constructor(style) {
    this.courses = lessons[style];
  }
  get lesson() {
    return this.courses[this.index];
  }
  get count() {
    return this.courses.length;
  }
  get complete() {
    return this.progress === this.lesson?.steps.length;
  }
  next() {
    this.index = this.index + 1 === this.count ? -1 : this.index + 1;
    this.reset();
  }
  reset() {
    this.progress = 0;
    this.failed = false;
  }
  canAct(c) {
    if (!this.lesson || this.complete || this.failed) return false;
    if (!this.index) return true;
    const next = this.lesson.steps[this.progress];
    return c.hero.motion === "idle" && c.partner?.motion === "idle" && !c.partner.invulnerable && !c.hero.cooldowns[next];
  }
  observe(events, c) {
    const path = this.lesson?.steps;
    if (!path || this.complete || this.failed) return;
    for (const e of events) {
      if (e.type !== "hit" || e.sourceId !== 0) continue;
      if (this.progress && e.combo === 1) {
        this.failed = true;
        return;
      }
      if (path[this.progress] === e.move) {
        this.progress++;
        if (this.complete) return;
      } else if (path[this.progress - 1] !== e.move) this.failed = true;
    }
    if (this.progress !== 0 && !c.duelCombos[0]) this.failed = true;
    if (this.index > 0 && c.hero.motion === "idle" && !c.projectiles.some((p) => p.sourceId === 0) && c.hero.cooldowns[path[this.progress]] > 0)
      this.failed = true;
  }
};

// src/game/content.ts
var HERO_IDS = ["wind", "frost", "thunder", "astral"];
var isHeroStyle = (value) => HERO_IDS.includes(value);
var WIDTH = 2020;
var EXIT_X = WIDTH - 129;
var STAGES = [
  {
    id: "vale",
    title: "\u843D\u67AB\u957F\u6865",
    story: "\u68D8\u7259\u65CF\u622A\u65AD\u4E86\u901A\u5F80\u767D\u66DC\u57CE\u7684\u53E4\u6865\u3002\u7A7F\u8FC7\u6865\u5934\uFF0C\u8FFD\u4E0A\u593A\u8D70\u706B\u79CD\u7684\u5DEB\u5E08\u3002",
    music: "day",
    danger: 1,
    waves: [
      [
        ["grunt", 813, 537],
        ["grunt", 1010, 637],
        ["caster", 1250, 515]
      ]
    ]
  },
  {
    id: "grove",
    title: "\u4F4E\u8BED\u4E4B\u68EE",
    story: "\u53E4\u8001\u7684\u5B88\u6797\u4EBA\u5DF2\u5316\u4E3A\u77F3\u50CF\u3002\u522B\u8BA9\u6797\u95F4\u7684\u91CD\u536B\u5835\u4F4F\u53BB\u8DEF\u3002",
    music: "day",
    danger: 1.035,
    waves: [
      [
        ["grunt", 760, 612],
        ["grunt", 928, 495],
        ["brute", 1225, 586]
      ],
      [
        ["caster", 1540, 536],
        ["grunt", 1430, 665],
        ["grunt", 445, 550]
      ]
    ]
  },
  {
    id: "dusk",
    title: "\u66AE\u949F\u57CE\u57A3",
    story: "\u66AE\u949F\u54CD\u8D77\uFF0C\u57CE\u5934\u5374\u6CA1\u6709\u5B88\u519B\u3002\u51FB\u6E83\u5DE1\u903B\u961F\uFF0C\u593A\u56DE\u901A\u5F80\u796D\u575B\u7684\u57CE\u95E8\u3002",
    music: "dusk",
    danger: 1.105,
    waves: [
      [
        ["brute", 836, 543],
        ["caster", 1224, 645],
        ["caster", 1380, 491]
      ],
      [
        ["grunt", 500, 633],
        ["brute", 1474, 590],
        ["grunt", 1240, 515],
        ["caster", 1710, 495]
      ]
    ]
  },
  {
    id: "moon",
    title: "\u661F\u6708\u56DE\u5ECA",
    story: "\u6708\u5149\u7167\u4EAE\u4E86\u60AC\u6D6E\u7684\u65AD\u77F3\u3002\u70EC\u738B\u7684\u6700\u540E\u4E00\u652F\u536B\u961F\u5B88\u5728\u56DE\u5ECA\u5C3D\u5934\u3002",
    music: "night",
    danger: 1.17,
    waves: [
      [
        ["brute", 951, 640],
        ["brute", 1183, 515],
        ["grunt", 741, 533],
        ["grunt", 1440, 578]
      ],
      [
        ["brute", 1270, 560],
        ["caster", 457, 596],
        ["caster", 1510, 498],
        ["grunt", 1525, 636]
      ]
    ]
  },
  {
    id: "altar",
    title: "\u70EC\u738B\u796D\u575B",
    story: "\u5C01\u5370\u7834\u788E\uFF0C\u963F\u523B\u9686\u4ECE\u5CA9\u6D46\u4E2D\u82CF\u9192\u3002\u8EB2\u5F00\u5B83\u7684\u6218\u65A7\uFF0C\u593A\u56DE\u82CD\u7A79\u706B\u79CD\u3002",
    music: "boss",
    danger: 1.22,
    waves: [[["boss", 1100, 565]]]
  }
];
var TIDE_STAGES = [
  {
    id: "beach",
    title: "\u6C90\u9633\u6D45\u6EE9",
    music: "surf",
    danger: 1.26,
    story: "\u706B\u79CD\u6307\u5411\u8FDC\u6D77\u3002\u6401\u6D45\u7684\u5546\u8239\u65C1\uFF0C\u8D64\u94B3\u6D77\u76D7\u6B63\u5728\u62A2\u593A\u9F99\u5BAB\u822A\u56FE\u3002",
    waves: [
      [
        ["grunt", 750, 542],
        ["grunt", 914, 630],
        ["caster", 1240, 553]
      ],
      [
        ["grunt", 490, 620],
        ["brute", 1340, 536],
        ["caster", 1640, 623]
      ]
    ]
  },
  {
    id: "coral",
    title: "\u73CA\u745A\u5723\u5802",
    music: "reef",
    danger: 1.31,
    story: "\u6D77\u4E0B\u7684\u5723\u5802\u4F20\u6765\u4F4E\u6C89\u7684\u541F\u548F\u3002\u7ED5\u5F00\u6C34\u6BCD\u7684\u6CD5\u7403\uFF0C\u7A7F\u8FC7\u73CA\u745A\u6797\u3002",
    waves: [
      [
        ["caster", 810, 611],
        ["caster", 1110, 510],
        ["grunt", 808, 512],
        ["grunt", 1440, 579]
      ],
      [
        ["brute", 1488, 570],
        ["caster", 1670, 500],
        ["caster", 432, 600],
        ["grunt", 1435, 659]
      ]
    ]
  },
  {
    id: "ruins",
    title: "\u6C89\u65E5\u795E\u6BBF",
    music: "reef",
    danger: 1.36,
    story: "\u6F6E\u6C34\u6F2B\u8FC7\u4E86\u5DE8\u50CF\u7684\u6307\u5C16\u3002\u51FB\u9000\u94C1\u951A\u5B88\u536B\uFF0C\u62A2\u5728\u65E5\u843D\u524D\u767B\u4E0A\u5317\u884C\u7684\u8239\u3002",
    waves: [
      [
        ["brute", 845, 511],
        ["brute", 1060, 652],
        ["grunt", 860, 646],
        ["caster", 1320, 560]
      ],
      [
        ["caster", 445, 532],
        ["grunt", 510, 632],
        ["brute", 1510, 514],
        ["grunt", 1600, 553],
        ["caster", 1765, 650]
      ]
    ]
  },
  {
    id: "harbor",
    title: "\u6781\u591C\u51BB\u6E2F",
    music: "aurora",
    danger: 1.4,
    story: "\u822A\u9053\u5DF2\u88AB\u575A\u51B0\u5C01\u6B7B\u3002\u907F\u5F00\u951A\u51FB\u7684\u4F59\u9707\uFF0C\u5FAA\u7740\u6781\u5149\u5BFB\u627E\u9F99\u738B\u7684\u5BAB\u6BBF\u3002",
    waves: [
      [
        ["brute", 825, 580],
        ["caster", 1220, 503],
        ["brute", 1345, 614],
        ["caster", 1590, 510]
      ],
      [
        ["brute", 504, 586],
        ["caster", 295, 510],
        ["brute", 1388, 506],
        ["grunt", 1530, 557],
        ["caster", 1630, 656]
      ]
    ]
  },
  {
    id: "palace",
    title: "\u5BD2\u6E0A\u9F99\u5BAB",
    music: "dragon",
    danger: 1.55,
    story: "\u7EF4\u65AF\u5854\u5728\u51B0\u5C01\u7684\u738B\u5EA7\u524D\u5C55\u5F00\u53CC\u7FFC\u3002\u51FB\u8D25\u5BD2\u6E0A\u4E4B\u4E3B\uFF0C\u8BA9\u6625\u98CE\u91CD\u8FD4\u5317\u6D77\u3002",
    waves: [[["boss", 1100, 565]]]
  }
];

// src/util/math.ts
function clamp2(n, min = 0, max = 1) {
  return Math.max(min, Math.min(max, n));
}
function rng(initial) {
  let seed = initial | 0;
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

// src/party/trial.ts
var TRIAL_LEVEL = 12;
var TRIAL_DURATION = 4 * 60 * 60;
var TRIAL_SUPPLY_CD = 270;
var RESCUE_TICKS = 7 * 60;
var ASSIST_TICKS = 270;
var ATTACK_SCALE = [1.6, 2.35, 2.7];
var otherStyle = (style) => style === "wind" ? "frost" : "wind";
var TRIAL_ROUTE = [
  {
    ...STAGES[2],
    danger: 1.55,
    waves: [
      [
        ["brute", 871, 626],
        ["brute", 1175, 511],
        ["grunt", 794, 514],
        ["caster", 1380, 634],
        ["caster", 1520, 529]
      ]
    ]
  },
  {
    ...STAGES[4],
    danger: 2.4,
    waves: [
      [
        ["boss", 1120, 551],
        ["grunt", 867, 650],
        ["caster", 1450, 630]
      ]
    ]
  },
  {
    ...TIDE_STAGES[4],
    danger: 2.8,
    waves: [
      [
        ["boss", 1142, 555],
        ["grunt", 836, 632],
        ["grunt", 844, 514],
        ["caster", 1500, 645]
      ]
    ]
  }
];
var standard = {
  maxHp: 1830,
  maxMp: 240,
  atk: 155,
  def: 92,
  crit: 0.18,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 }
};
var supplies = () => ({ hp: 3, mp: 2 });
var cooldown = () => ({ hp: 0, mp: 0 });
var buttons2 = [
  "attack",
  "jump",
  "dash",
  "rise",
  "rush",
  "spin",
  "slam",
  "wave",
  "ultimate",
  "hp",
  "mp"
];
var BUTTON_MASK = (1 << buttons2.length) - 1;
var ACTIVITY_MASK = (1 << 21) - 1;
var MAX_INPUT = (1 << 26) - 1;
function packInput(input) {
  const axis = (v = 0) => Math.round(clamp2(v, -1, 1) * 15) & 31;
  let mask = axis(input.x) << 11 | axis(input.y) << 16 | (clamp2(Math.floor(input.targetId ?? 0), 0, 31) & 31) << 21;
  for (let i = 0; i < buttons2.length; i++) if (input[buttons2[i]]) mask |= 1 << i;
  return mask;
}
function unpackInput(mask) {
  const axis = (n) => Math.max(-1, (n << 27 >> 27) / 15);
  const result = { x: axis(mask >> 11), y: axis(mask >> 16), targetId: mask >> 21 || void 0 };
  for (let i = 0; i < buttons2.length; i++) if (mask & 1 << i) result[buttons2[i]] = true;
  return result;
}
function validInput(n) {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= MAX_INPUT;
}
var Trial = class {
  constructor(seed, style = "wind", partnerStyle = otherStyle(style)) {
    this.seed = seed;
    this.style = style;
    this.partnerStyle = partnerStyle;
    this.enter();
  }
  combat;
  frame = 0;
  round = 0;
  elapsed = 0;
  kills = 0;
  roundKills = 0;
  maxCombo = 0;
  dodges = 0;
  damage = 0;
  taken = 0;
  revives = 0;
  /** Each fallen swordfighter is recalled once per wave if their ally survives. */
  rescue = [-1, -1];
  stock = [supplies(), supplies()];
  cooldowns = [cooldown(), cooldown()];
  phase = "ready";
  age = 0;
  last = [0, 0];
  lastActive = [-Infinity, -Infinity];
  get stage() {
    return TRIAL_ROUTE[this.round];
  }
  get realm() {
    return this.round === 2 ? "sea" : "sky";
  }
  get countdown() {
    return this.phase === "ready" ? Math.max(0, Math.ceil((this.delay - this.age) / 60)) : 0;
  }
  get delay() {
    return this.round === 0 ? 130 : 82;
  }
  get done() {
    return this.phase === "won" || this.phase === "defeat";
  }
  /** Use simulation frames so pausing, latency and wall clocks never change the AI decision. */
  active(seat) {
    const elapsedRescue = this.rescue[seat] > 0 ? RESCUE_TICKS - this.rescue[seat] : 0;
    return this.frame - elapsedRescue - this.lastActive[seat] < ASSIST_TICKS;
  }
  enter() {
    const c = new Combat({
      seed: this.seed + this.round * 999,
      difficulty: this.stage.danger,
      realm: this.realm,
      width: WIDTH,
      minY: 492,
      maxY: 676,
      x: 362,
      y: 535,
      stats: standard,
      style: this.style,
      rage: 60,
      partner: { x: 469, y: 638, stats: standard, style: this.partnerStyle, rage: 60 }
    });
    this.combat = c;
    for (const [kind, x, y] of this.stage.waves[0]) {
      const atk = Math.round(FOE_INFO[kind].atk * ATTACK_SCALE[this.round]);
      c.spawn(kind, x, y, { level: TRIAL_LEVEL + this.round, atk });
    }
    this.age = this.roundKills = 0;
    this.phase = "ready";
    this.rescue = [-1, -1];
    this.cooldowns = [cooldown(), cooldown()];
    this.last = [0, 0];
    this.lastActive = [-Infinity, -Infinity];
  }
  supply(seat, k, events) {
    const h = this.combat.heroes[seat];
    if (!h.hp || !this.stock[seat][k] || this.cooldowns[seat][k]) return;
    const before = h[k];
    if (!this.combat.heal(k === "hp" ? 730 : 0, k === "mp" ? 120 : 0, h.id)) return;
    this.stock[seat][k]--;
    this.cooldowns[seat][k] = TRIAL_SUPPLY_CD;
    events.push({ type: "team-heal", seat, supply: k, amount: Math.ceil(h[k] - before) });
  }
  step(a, b) {
    if (this.done) return [];
    this.frame++;
    this.age++;
    if (this.phase === "ready") {
      if (this.age < this.delay) return [];
      this.phase = "combat";
      this.age = 0;
    }
    if (this.phase === "interlude") {
      this.combat.step({}, {});
      if (this.age < 110) return [];
      if (this.round < TRIAL_ROUTE.length - 1) {
        this.round++;
        this.enter();
        return [{ type: "team-room" }];
      }
      this.phase = "won";
      return [{ type: "team-victory" }];
    }
    const c = this.combat, events = [];
    this.elapsed++;
    for (const index of [0, 1]) {
      const input = index === 0 ? a : b;
      if (c.heroes[index].hp && input & ACTIVITY_MASK) this.lastActive[index] = this.frame;
      const pressed = input & ~this.last[index];
      if (this.cooldowns[index].hp) this.cooldowns[index].hp--;
      if (this.cooldowns[index].mp) this.cooldowns[index].mp--;
      if (pressed & 1 << 9) this.supply(index, "hp", events);
      if (pressed & 1 << 10) this.supply(index, "mp", events);
      if (this.rescue[index] > 0 && --this.rescue[index] === 0) {
        if (c.revive(-index)) {
          this.revives++;
          events.push({ type: "team-revive", seat: index });
        }
      }
    }
    this.last[0] = a;
    this.last[1] = b;
    const hits = c.step(unpackInput(a), unpackInput(b));
    for (const e of hits) {
      events.push(e);
      if (e.type === "death") {
        if (e.kind === "hero") {
          const seat = e.id === 0 ? 0 : 1;
          if (this.rescue[seat] === -1) this.rescue[seat] = RESCUE_TICKS;
        } else {
          this.kills++;
          this.roundKills++;
        }
      }
      if (e.type === "hit") {
        if (e.kind !== "hero") this.damage += e.damage;
        else this.taken += e.damage;
      }
      if (e.type === "perfect") this.dodges++;
    }
    this.maxCombo = Math.max(this.maxCombo, c.combo);
    if (c.defeated || this.elapsed >= TRIAL_DURATION) {
      this.phase = "defeat";
      events.push({ type: "team-failure" });
    } else if (c.cleared) {
      this.phase = "interlude";
      this.age = 0;
    }
    return events;
  }
  /** Compact verification of a peer's replay, independent of floating-point display jitter. */
  checksum() {
    let value = (this.round + 1) * 3107 + this.frame;
    const mix = (n) => {
      value = Math.imul(value ^ Math.round(n * 32), 16777619);
    };
    for (const h of this.combat.heroes) {
      mix(h.x);
      mix(h.y);
      mix(h.hp);
      mix(h.mp);
      mix(h.rage);
      mix(h.charge);
    }
    for (const f of this.combat.foes) {
      mix(f.x);
      mix(f.y);
      mix(f.hp);
    }
    mix(this.kills);
    mix(this.elapsed);
    return value >>> 0;
  }
};

// src/party/duel.ts
var DUEL_SECONDS = 60;
var score = () => ({ damage: 0, hits: 0, dodges: 0, maxCombo: 0, casts: 0 });
var standard2 = {
  maxHp: 3e3,
  maxMp: 240,
  atk: 150,
  def: 90,
  crit: 0.12,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 }
};
var Duel = class {
  constructor(seed, style, partnerStyle = otherStyle(style), grade = 0, training = false) {
    this.seed = seed;
    this.style = style;
    this.partnerStyle = partnerStyle;
    this.grade = grade;
    this.training = !!training;
    this.coach = new Coach(style);
    if (training === "guided") this.coach.next();
    this.enter();
  }
  frame = 0;
  elapsed = 0;
  round = 0;
  age = 0;
  stoppedAt = 0;
  phase = "ready";
  combat;
  totals = [score(), score()];
  wins = [0, 0];
  rounds = [];
  targetMoving = false;
  practiceTicks = 0;
  firstHit = false;
  exhibition = false;
  prize;
  bot;
  coach;
  training;
  get done() {
    return this.phase === "won" || this.phase === "defeat";
  }
  get winner() {
    return this.wins[0] === this.wins[1] ? -1 : this.wins[0] > this.wins[1] ? 0 : 1;
  }
  get remaining() {
    return Math.max(
      0,
      DUEL_SECONDS - Math.floor((this.phase === "ready" ? 0 : this.phase === "combat" ? this.age : this.stoppedAt) / 60)
    );
  }
  get countdown() {
    return Math.max(1, Math.ceil((this.delay - this.age) / 60));
  }
  get delay() {
    return this.round === 0 ? 136 : 94;
  }
  get dps() {
    return Math.round(this.totals[0].damage * 60 / Math.max(60, this.practiceTicks));
  }
  enter() {
    const seed = this.seed + this.round * 33013;
    const spacing = this.training ? this.coach.index === 0 ? 58 : 109 : 292;
    const c = this.combat = new Combat({
      seed,
      width: WIDTH,
      minY: 492,
      maxY: 676,
      duel: true,
      duelBounds: { left: 510, right: 1510 },
      x: WIDTH / 2 - spacing,
      y: 590,
      stats: standard2,
      style: this.style,
      rage: this.training ? 100 : 38,
      partner: { x: WIDTH / 2 + spacing, y: 590, stats: standard2, style: this.partnerStyle, rage: 38 }
    });
    c.hero.dir = 1;
    c.partner.dir = -1;
    this.bot = new SparringPartner(seed, this.grade);
    this.age = 0;
    this.phase = this.training ? "combat" : "ready";
  }
  resetTraining() {
    if (!this.training) return false;
    this.totals = [score(), score()];
    this.firstHit = false;
    this.coach.reset();
    this.practiceTicks = this.elapsed = 0;
    this.enter();
    return true;
  }
  auto(seat) {
    if (this.phase !== "combat" || this.training && !this.targetMoving) return 0;
    return this.bot.decide(this, seat);
  }
  step(first, second) {
    if (this.done) return [];
    this.frame++;
    this.age++;
    if (this.phase === "ready") {
      if (this.age < this.delay) return [];
      this.phase = "combat";
      this.age = 0;
      return [{ type: "duel-go" }];
    }
    if (this.phase === "interlude") {
      if (this.combat.heroes.some((h) => !h.hp)) this.combat.step();
      if (this.age === 29) return [{ type: "duel-point" }];
      if (this.age < 119) return [];
      if (this.round === 2 || this.wins.some((n) => n === 2)) {
        this.phase = this.winner === 0 ? "won" : "defeat";
        return [{ type: "duel-end" }];
      }
      this.round++;
      this.enter();
      return [{ type: "duel-room" }];
    }
    this.elapsed++;
    const c = this.combat;
    const outcomes = c.step(unpackInput(first), unpackInput(second));
    const events = outcomes;
    if (this.training && this.coach.lesson && !this.coach.complete) {
      this.coach.observe(outcomes, c);
      if (this.coach.complete) events.push({ type: "drill-clear" });
    }
    for (const e of events) {
      if (e.type === "hit") {
        const i = e.sourceId === 0 ? 0 : 1;
        const t = this.totals[i];
        t.hits++;
        t.maxCombo = Math.max(t.maxCombo, e.combo, c.duelCombos[i]);
        t.damage += e.damage;
        if (i === 0) this.firstHit = true;
      } else if (e.type === "perfect") this.totals[e.id === 0 ? 0 : 1].dodges++;
      else if (e.type === "action" && e.kind === "hero" && Object.hasOwn(skillsFor(e.id === 0 ? this.style : this.partnerStyle), e.motion))
        this.totals[e.id === 0 ? 0 : 1].casts++;
    }
    if (this.training) {
      if (this.firstHit) this.practiceTicks++;
      for (const hero of c.heroes) hero.hp = hero.maxHp;
      c.hero.mp = c.hero.maxMp;
      c.hero.rage = 100;
      return events;
    }
    const [a, b] = c.heroes;
    if (!a.hp || !b.hp || this.age >= DUEL_SECONDS * 60) {
      const result = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
      if (result !== -1) this.wins[result]++;
      this.rounds.push(result);
      this.stoppedAt = this.age;
      this.age = 0;
      this.phase = "interlude";
      c.projectiles.length = 0;
      events.push({ type: "duel-ko" });
    }
    return events;
  }
  checksum() {
    let value = this.frame + 3107 * (this.round + 1);
    const mix = (n) => {
      value = Math.imul(value ^ Math.round(n * 32), 16777619);
    };
    const c = this.combat;
    for (const [i, h] of c.heroes.entries()) {
      for (const n of [
        h.x,
        h.y,
        h.z,
        h.hp,
        h.mp,
        h.rage,
        h.charge,
        h.dashCooldown,
        h.invulnerable,
        ...Object.values(h.cooldowns),
        this.wins[i],
        this.totals[i].damage,
        c.duelCombos[i],
        c.duelMarks[i]
      ])
        mix(n);
    }
    for (const s of c.projectiles) {
      mix(s.x);
      mix(s.y);
    }
    mix(this.age);
    mix(this.elapsed);
    return value >>> 0;
  }
};
var SparringPartner = class {
  constructor(seed, grade) {
    this.grade = grade;
    this.random = rng(seed + 9731);
  }
  next = 0;
  defenseReady = 0;
  seenMotion = "";
  motionProgress = -1;
  waveId = -1;
  plan = {};
  random;
  decide(d, seat) {
    const time = d.age;
    if (time < this.next) return packInput(this.plan);
    const c = d.combat;
    const h = c.heroes[seat], p = c.heroes[1 - seat], r = this.random, g = this.grade;
    const dx = p.x - h.x, dy = p.y - h.y, lane = Math.abs(dy), distance = Math.abs(dx);
    const direction = Math.sign(dx);
    const toward = lane > 22 ? Math.sign(dy) : 0;
    const skills2 = skillsFor(h.style);
    const can = (k) => !h.cooldowns[k] && h.mp >= skills2[k].mp;
    const same = lane < 55;
    const wave = c.projectiles.find(
      (s) => s.sourceId !== h.id && Math.abs(s.x - h.x) < 255 && Math.abs(s.y - h.y) < 78 && (h.x - s.x) * s.vx > 0
    );
    const attacking = ["rise", "slash3", "spin", "slam", "rush", "ultimate"].includes(p.motion);
    if (p.motion !== this.seenMotion || p.progress < this.motionProgress) this.seenMotion = "";
    this.motionProgress = p.progress;
    const incoming = wave && wave.id !== this.waveId;
    const casting = p.style === "astral";
    const mage = h.style === "astral";
    const reach = casting ? p.motion === "ultimate" ? ASTRAL.ultimateRange : p.motion === "slam" ? ASTRAL.slamRange : p.motion === "rise" ? ASTRAL.riseRange : p.motion === "spin" ? ASTRAL.spinRadius : 175 : p.motion === "ultimate" ? 465 : 202;
    const melee = attacking && this.seenMotion !== p.motion && distance < reach && lane < 96;
    const danger = incoming || melee;
    this.next = time + [16, 12, 8][g] + Math.round(r() * [17, 11, 7][g]);
    const step = { x: distance > (mage ? 405 : 119) ? direction : 0, y: toward };
    let action2 = {};
    const reacts = danger && time >= this.defenseReady && !h.dashCooldown;
    if (reacts) {
      this.defenseReady = time + [53, 35, 24][g];
      if (incoming) this.waveId = wave.id;
      if (melee) this.seenMotion = p.motion;
    }
    if (time < [42, 22, 12][g]) step.x = 0;
    else if (reacts && r() < [0.08, 0.23, 0.47][g]) {
      step.x = distance > 120 ? direction : h.x < 800 ? 1 : h.x > 1220 ? -1 : -direction;
      step.y = h.y > 585 ? -1 : 1;
      action2 = { dash: true };
    } else if (can("ultimate") && h.rage === 100 && distance < (mage ? ASTRAL.ultimateRange - 50 : 392) && lane < 135 && r() < [0.28, 0.68, 0.94][g]) {
      action2 = { ultimate: true };
    } else if (same && distance > 290 && distance < 805 && can("wave") && r() < [0.28, 0.69, 0.79][g]) {
      action2 = { wave: true };
    } else if (mage) {
      const room = direction > 0 ? h.x - 510 : 1510 - h.x;
      if (distance < 172 && g > 0 && room > 130) step.x = -direction;
      if (same && distance < ASTRAL.standOff + 35) step.attack = true;
      if (distance < 188 && room < 136 && can("rush") && r() < [0.08, 0.33, 0.68][g]) action2 = { rush: true };
      else if (lane < 87) {
        const casts = [];
        if (distance < ASTRAL.spinRadius - 28) casts.push("spin");
        if (distance < ASTRAL.riseRange) casts.push("rise");
        if (distance < ASTRAL.slamRange) casts.push("slam");
        if (same && distance > 114) casts.push("wave");
        const move = casts.find((k) => can(k) && r() < [0.105, 0.305, 0.625][g]);
        if (move) action2[move] = true;
      }
    } else if (distance > 167 && distance < 460 && same && can("rush") && r() < [0.24, 0.61, 0.92][g]) {
      action2 = { rush: true };
    } else if (distance <= 195 && lane <= 71) {
      const choices = p.z > 18 ? ["spin", "slam", "rise", "rush"] : h.charge === 3 ? ["rush", "spin", "rise", "slam"] : ["rise", "spin", "slam", "rush"];
      const move = choices.find((k) => can(k) && r() < [0.17, 0.45, 0.79][g]);
      if (move) action2[move] = true;
      step.attack = true;
    } else if (g && p.motion === "wave" && distance > 375 && same && r() < 0.48) action2 = { jump: true };
    if (g === 0 && r() < 0.35) {
      step.x = step.y = 0;
      delete step.attack;
      action2 = {};
    }
    this.plan = step;
    return packInput({ ...step, ...action2 });
  }
};

// server/rooms.ts
var import_node_crypto = require("node:crypto");

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// src/party/protocol.ts
var TRIAL_VERSION = 4;
var TRIAL_PATH = "/party/v1";

// server/rooms.ts
var MAX_ROOMS = 100;
var LOBBY_TIMEOUT = 5 * 6e4;
var MAX_PAUSE = 3 * 6e4;
var tickMs = 1e3 / 60;
function attachRooms(server2) {
  const sockets = new import_websocket_server.default({ noServer: true, maxPayload: 512, perMessageDeflate: false });
  const rooms = /* @__PURE__ */ new Map(), clients = /* @__PURE__ */ new Set();
  function send(c, data) {
    if (c.socket.readyState !== import_websocket.default.OPEN) return;
    if (c.socket.bufferedAmount > 128e3) {
      c.socket.terminate();
      return;
    }
    c.socket.send(JSON.stringify(data));
  }
  function stop(c, reason) {
    if (reason) send(c, { kind: "end", reason });
    c.room = void 0;
    if (c.socket.readyState === import_websocket.default.OPEN) c.socket.close(1e3);
  }
  function both(room, msg) {
    send(room.host, msg);
    if (room.guest) send(room.guest, msg);
  }
  function destroy(room, reason) {
    rooms.delete(room.code);
    stop(room.host, reason);
    if (room.guest) stop(room.guest, reason);
  }
  function attach(c, r, seat) {
    c.room = r;
    send(c, { kind: "start", seed: r.trial.seed, duel: r.duel, style: r.style, partner: r.partner, seat });
  }
  function receive(c, data) {
    if (!data || typeof data !== "object" || Array.isArray(data))
      return c.room ? destroy(c.room, "bad") : stop(c, "bad");
    const m = data;
    const now = performance.now();
    const room = c.room;
    if (!room) {
      if (m.version !== TRIAL_VERSION) return stop(c, "version");
      if (m.duel !== void 0 && typeof m.duel !== "boolean") return stop(c, "bad");
      if (m.kind === "host" && isHeroStyle(m.style)) {
        const partner = m.partner ?? otherStyle(m.style);
        if (!isHeroStyle(partner) || !m.duel && m.style === partner) return stop(c, "bad");
        if (rooms.size >= MAX_ROOMS) return stop(c, "capacity");
        let code;
        do
          code = String((0, import_node_crypto.randomInt)(1e5, 1e6));
        while (rooms.has(code));
        c.room = {
          code,
          duel: m.duel === true,
          style: m.style,
          partner,
          host: c,
          createdAt: now,
          carried: 0,
          previous: now,
          pausedAt: 0,
          inputs: []
        };
        rooms.set(code, c.room);
        return send(c, { kind: "lobby", code });
      }
      if (m.kind === "join" && typeof m.code === "string" && /^[0-9]{6}$/.test(m.code)) {
        const matched = rooms.get(m.code);
        if (!matched || matched.host.socket.readyState !== import_websocket.default.OPEN) return stop(c, "missing");
        if (matched.guest) return stop(c, "busy");
        if (matched.duel !== (m.duel === true)) return stop(c, "mode");
        matched.guest = c;
        matched.previous = now;
        const Simulation = matched.duel ? Duel : Trial;
        matched.trial = new Simulation((0, import_node_crypto.randomInt)(1, 2 ** 30), matched.style, matched.partner);
        attach(matched.host, matched, 0);
        attach(c, matched, 1);
        return;
      }
      return stop(c, "bad");
    }
    if (!room.guest || !room.trial) return;
    if (m.kind === "input" && validInput(m.mask)) {
      if (room.pausedAt) return;
      c.taps |= ~c.lastMask & m.mask & BUTTON_MASK;
      c.lastMask = m.mask;
    } else if (m.kind === "pause" && typeof m.value === "boolean") {
      c.paused = m.value;
      const wasPaused = room.pausedAt > 0;
      if (room.host.paused || room.guest.paused) {
        if (!wasPaused) room.pausedAt = now;
      } else {
        room.pausedAt = 0;
        room.previous = now;
      }
      if (wasPaused !== !!room.pausedAt) {
        for (const p of [room.host, room.guest]) p.lastMask = p.taps = 0;
        both(room, { kind: "paused", value: !!room.pausedAt });
      }
    }
  }
  function update() {
    const now = performance.now();
    for (const r of rooms.values()) {
      const { host, guest, trial } = r;
      if (!guest || !trial) {
        if (now - r.createdAt > LOBBY_TIMEOUT) destroy(r, "timeout");
        continue;
      }
      if (r.pausedAt) {
        if (now - r.pausedAt > MAX_PAUSE) destroy(r, "timeout");
        continue;
      }
      r.carried += Math.min(now - r.previous, 150);
      r.previous = now;
      while (r.carried >= tickMs && !trial.done) {
        const a = host.lastMask | host.taps, b = guest.lastMask | guest.taps;
        host.taps = guest.taps = 0;
        r.carried -= tickMs;
        trial.step(a, b);
        r.inputs.push(a, b);
      }
      if (r.inputs.length >= 4 || trial.done) {
        const known = trial.frame;
        both(r, {
          kind: "frames",
          start: known - r.inputs.length / 2,
          inputs: r.inputs,
          checksum: known % 120 < 2 || trial.done ? trial.checksum() : void 0
        });
        r.inputs = [];
      }
      if (trial.done) {
        both(r, {
          kind: "done",
          won: trial.phase === "won",
          draw: trial instanceof Duel ? trial.winner === -1 : void 0,
          checksum: trial.checksum()
        });
        destroy(r);
      }
    }
  }
  const loop = setInterval(update, 8);
  const heart = setInterval(() => {
    for (const c of clients) {
      if (!c.heartbeat || !c.room && performance.now() - c.connectedAt > 15e3) {
        c.socket.terminate();
        continue;
      }
      c.heartbeat = false;
      if (c.socket.readyState === import_websocket.default.OPEN) c.socket.ping();
    }
  }, 15e3);
  loop.unref();
  heart.unref();
  sockets.on("connection", (socket) => {
    const now = performance.now();
    const c = {
      socket,
      lastMask: 0,
      taps: 0,
      paused: false,
      heartbeat: true,
      connectedAt: now,
      rateWindow: now,
      messages: 0
    };
    clients.add(c);
    socket.on("pong", () => {
      c.heartbeat = true;
    });
    socket.on("close", () => {
      clients.delete(c);
      if (c.room) destroy(c.room, "departed");
    });
    socket.on("error", () => socket.terminate());
    socket.on("message", (buf, binary) => {
      if (socket.readyState !== import_websocket.default.OPEN) return;
      const time = performance.now();
      if (time - c.rateWindow > 1e3) {
        c.rateWindow = time;
        c.messages = 0;
      }
      if (binary || ++c.messages > 180) {
        socket.close(1008);
        return;
      }
      try {
        receive(c, JSON.parse(buf.toString()));
      } catch {
        socket.close(1007);
      }
    });
  });
  server2.on("upgrade", (req, socket, head) => {
    if (req.url !== TRIAL_PATH) return;
    const origin = req.headers.origin;
    const allowed = /* @__PURE__ */ new Set([req.headers.host, process.env.PREVIEW_HOST]);
    if (origin) {
      try {
        if (!allowed.has(new URL(origin).host)) {
          socket.destroy();
          return;
        }
      } catch {
        socket.destroy();
        return;
      }
    }
    if (clients.size >= MAX_ROOMS * 2 + 24) {
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit("connection", ws, req));
  });
  server2.on("close", () => {
    clearInterval(loop);
    clearInterval(heart);
    for (const c of clients) c.socket.terminate();
    sockets.close();
  });
  return { rooms, clients };
}

// server/start.ts
var mime = {
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};
var compressed = /* @__PURE__ */ new Map();
var root = (0, import_node_path.resolve)(process.env.WEB_ROOT || "dist");
if (!(0, import_node_fs.existsSync)((0, import_node_path.join)(root, "index.html")))
  throw new Error("Build the game with npm run build before starting it.");
var server = (0, import_node_http.createServer)(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let path;
  try {
    path = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (path === "/") path = "/index.html";
  const ext = (0, import_node_path.extname)(path);
  if (!mime[ext] || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  const file = (0, import_node_path.join)(root, path);
  try {
    const meta = await (0, import_promises.stat)(file);
    if (!meta.isFile()) throw new Error();
    const id = 'W/"' + meta.size + "-" + Math.trunc(meta.mtimeMs) + '"';
    res.setHeader("Content-Type", mime[ext]);
    res.setHeader(
      "Cache-Control",
      path.startsWith("/assets/") ? "public,max-age=31536000,immutable" : "no-cache"
    );
    res.setHeader("ETag", id);
    res.setHeader("Vary", "Accept-Encoding");
    if (req.headers["if-none-match"] === id) {
      res.writeHead(304).end();
      return;
    }
    if ([".js", ".css", ".json", ".html"].includes(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      if (!compressed.has(file + id)) compressed.set(file + id, (0, import_node_zlib.gzipSync)(await (0, import_promises.readFile)(file), { level: 6 }));
      const bytes = compressed.get(file + id);
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Content-Length", bytes.byteLength);
      res.end(req.method === "HEAD" ? void 0 : bytes);
    } else {
      res.setHeader("Content-Length", meta.size);
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      (0, import_node_fs.createReadStream)(file).on("error", () => res.destroy()).pipe(res);
    }
  } catch {
    res.writeHead(404).end();
  }
});
attachRooms(server);
server.listen(Number(process.env.PORT || 3e3), process.env.HOST || "0.0.0.0", () => {
  const addr = server.address();
  if (addr && typeof addr === "object") console.log("Emberfall | http://localhost:" + addr.port);
});
