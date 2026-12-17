/*
 * Boots the TIC-80 emulator.
 *
 * Local change to upstream's player page: the cart comes from this page's own
 * ?cart= parameter instead of being hardcoded by an export. The emulator only
 * reads `arguments` while it starts up, so it must be set before tic80.js
 * loads - which is why this script loads the emulator itself rather than
 * leaving it to the runtime.
 *
 * An external file, not an inline script: a tile policy in force may allow
 * only 'self', and an inline one would be dropped.
 */
var params = new URLSearchParams(location.search);
var cart = params.get('cart');
var cartPath = './cart.tic';

/*
 * The emulator refuses any cartridge argument that does not end in `.tic`
 * (cart_argument(), sokol main.c) and picks the parser from the name's
 * extension, so a blob or PDS URL - which has no extension - loads as a black
 * screen. Give it a local name instead and answer its request for that name
 * with the real cart's bytes.
 */
if (cart) {
    var cartUrl = cart;
    var cartHref = new URL(cartPath, document.baseURI).href;
    var loadCart = window.fetch.bind(window);
    /* The emulator treats an unreadable cart as "no cart" and exits to a
       blank canvas, so a failed fetch has to be reported from here. */
    loadCart(cartUrl)
        .then(function (response) {
            if (response.ok) return;
            throw new Error(response.status + ' ' + response.statusText);
        })
        .catch(function (error) {
            var status = document.createElement('p');
            status.style.cssText =
                'position:absolute;inset:0;margin:0;display:grid;place-items:center;' +
                'font:16px system-ui,sans-serif;color:#deeed6;text-align:center;padding:24px';
            status.textContent = 'This game could not be loaded: ' + error.message;
            document.body.appendChild(status);
        });
    window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : input.url;
        var isCart = false;
        try {
            isCart = new URL(url, document.baseURI).href === cartHref;
        } catch (e) {
            /* Not a URL we can compare. */
        }
        if (!isCart) return loadCart(input, init);
        return loadCart(cartUrl, init).then(function (response) {
            if (!response.ok) return response;
            return response.blob().then(function (blob) {
                return new Response(new File([blob], 'cart.tic'), {
                    headers: {
                        'Content-Type': 'application/octet-stream',
                    },
                });
            });
        });
    };
    cart = cartPath;
}

var Module = {
    canvas: document.getElementById('canvas'),
    arguments: cart ? [cart] : [],
};
/*
 * The emulator builds its own WebGL attributes, so the only place to ask for
 * a readable back buffer - needed to capture a thumbnail once the game has
 * drawn - is the canvas, before it is ever asked for a context. Without this
 * every capture comes back blank.
 */
(function () {
    var canvas = document.getElementById('canvas');
    var getContext = canvas.getContext.bind(canvas);
    canvas.getContext = function (type, attrs) {
        if (type === 'webgl2' || type === 'webgl') {
            attrs = Object.assign({}, attrs, { preserveDrawingBuffer: true });
        }
        return getContext(type, attrs);
    };
})();
/* Inline handlers are blocked by a tile policy that allows only 'self'. */
document.getElementById('canvas').addEventListener('contextmenu', function (event) {
    event.preventDefault();
});
document.getElementById('canvas').addEventListener('mousedown', function () {
    window.focus();
});
document.getElementById('canvas').focus();

/*
 * A tile stores the wasm gzipped when it is over the loader's limit, and a
 * service worker's response is not content-decoded, so read the bytes here,
 * decompress if needed, and hand them to Emscripten. On the legacy page they
 * are plain, and this is just one fetch instead of two.
 */
fetch('tic80.wasm')
    .then(function (response) {
        if (!response.ok) throw new Error(response.status + ' ' + response.statusText);
        return response.arrayBuffer();
    })
    .then(function (buffer) {
        var bytes = new Uint8Array(buffer);
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
            return new Response(
                new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
            ).arrayBuffer();
        }
        return buffer;
    })
    .then(function (wasm) {
        Module.wasmBinary = wasm;
    })
    .catch(function () {
        /* Let Emscripten fetch it itself and report what it finds. */
    })
    .then(function () {
        var script = document.createElement('script');
        script.src = 'tic80.js';
        document.head.appendChild(script);
    });
