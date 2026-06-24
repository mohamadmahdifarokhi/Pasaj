// Jest setup file to polyfill missing globals for Node.js test environment

// Polyfill File and Blob for cheerio/undici
global.File = class File {
  constructor(bits, name, options) {
    this.bits = bits;
    this.name = name;
    this.options = options;
  }
};

global.Blob = class Blob {
  constructor(bits, options) {
    this.bits = bits;
    this.options = options;
  }
};

// Polyfill FormData if needed
if (typeof global.FormData === 'undefined') {
  global.FormData = class FormData {
    constructor() {
      this.data = new Map();
    }
    append(key, value) {
      this.data.set(key, value);
    }
    get(key) {
      return this.data.get(key);
    }
  };
}
