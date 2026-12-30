// Run with: node --test scripts/test-checkin-video.cjs
const { readFileSync } = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const root = path.resolve(__dirname, '..')
const helper = readFileSync(path.join(root, 'src/utils/nativeCheckinVideo.js'), 'utf8').replace(/export /g, '')
const downloadHelper = readFileSync(path.join(root, 'src/utils/videoDownload.js'), 'utf8').replace(/export /g, '')
const vue = readFileSync(path.join(root, 'src/pages/checkinVideo.vue'), 'utf8')
const script = vue.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"][^'"]+['"]\s*/g, '')
    .replace('export default', 'component =')
// DOM, XHR and clipboard are mocked: these tests verify download lifecycles and
// check-in isolation, not actual browser downloads or a physical wallet device.
function page(native = true, options = {}) {
    const sent = [], navigation = [], posts = [], timers = new Map(), session = new Map(), events = new Map()
    const downloads = [], copies = [], toasts = [], messages = [], requests = [], objectURLs = [], revokedURLs = []
    let timerId = 0
    const container = () => ({
        children: [],
        appendChild(node) { this.children.push(node); node.parentNode = this },
        removeChild(node) { this.children.splice(this.children.indexOf(node), 1); node.parentNode = null },
    })
    const videoPage = container(), body = container()
    const document = {
        body, addEventListener() {}, removeEventListener() {}, hidden: false,
        createElement(tag) {
            assert.equal(tag, 'a')
            const link = {
                style: {}, parentNode: null,
                click() {
                    if (options.downloadError) throw options.downloadError
                    downloads.push({ href: this.href, filename: this.download, target: this.target, rel: this.rel, container: this.parentNode })
                },
            }
            if (options.downloadSupported !== false) link.download = ''
            return link
        },
    }
    class MockXHR {
        constructor() {
            this.headers = {}
            this.responseHeaders = {}
            this.abortCalls = 0
            requests.push(this)
        }
        open(method, url, async) {
            this.method = method; this.url = url; this.async = async
            if (options.requestError) throw options.requestError
        }
        setRequestHeader(name, value) { this.headers[name] = value }
        getResponseHeader(name) { return this.responseHeaders[name.toLowerCase()] || null }
        send(body) { this.sent = true; this.body = body }
        abort() { this.abortCalls += 1; if (this.onabort) this.onabort() }
        receiveHeaders(size) {
            this.readyState = 2
            if (size !== undefined) this.responseHeaders['content-length'] = String(size)
            if (this.onreadystatechange) this.onreadystatechange()
        }
        progress(loaded, total) {
            if (this.onprogress) this.onprogress({ loaded, total, lengthComputable: total !== undefined })
        }
        respond({ status = 200, size = 1024, type = 'video/mp4' } = {}) {
            this.status = status; this.response = { size, type }
            if (this.onload) this.onload()
        }
        fail(kind) { const callback = this['on' + kind]; if (callback) callback() }
    }
    const window = {
        location: { href: 'https://www.aixquant.net/aix/checkin-video' },
        navigator: { userAgent: options.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0', maxTouchPoints: options.maxTouchPoints || 0 },
        ethereum: options.ethereum,
        setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id },
        clearTimeout(id) { timers.delete(id) },
        setInterval() { return ++timerId }, clearInterval() {},
        addEventListener(type, fn) { events.set(type, fn) },
        removeEventListener(type) { events.delete(type) },
        dispatchEvent(event) { const fn = events.get(event.type); if (fn) fn(event) },
        XMLHttpRequest: options.xhrSupported === false ? undefined : MockXHR,
        URL: options.blobSupported === false ? undefined : {
            createObjectURL(blob) {
                if (options.objectURLError) throw options.objectURLError
                const url = 'blob:https://www.aixquant.net/download-' + (objectURLs.length + 1)
                objectURLs.push({ url, blob })
                return url
            },
            revokeObjectURL(url) { revokedURLs.push(url) },
        },
    }
    if (native) {
        window.__AIX_NATIVE_CHECKIN_VIDEO__ = 1
        window.sendMessageToFlutter = value => sent.push(JSON.parse(value))
    }
    const context = vm.createContext({
        component: null, window, document,
        URL, Event: class Event { constructor(type) { this.type = type } }, console: { log() {} },
        sessionStorage: { getItem: key => session.get(key), setItem: (key,v) => session.set(key,v), removeItem: key => session.delete(key) },
    })
    vm.runInContext(helper + '\n' + downloadHelper + '\n' + script, context)
    const component = context.component
    const state = Object.assign(component.data(), {
        $refs: { videoPage }, $route: { query: { returnTo: '/home' } }, $router: { replace: p => navigation.push(p) },
        $t: t => t, $toast: text => toasts.push(text), $nextTick: fn => fn(),
        $copyText(value, target) {
            copies.push({ value, container: target })
            return options.copyText ? options.copyText(value, target) : Promise.resolve()
        },
        $messageTip: { success: text => messages.push(text) },
        $http: { post: url => { posts.push(url); return Promise.resolve({ code: 200 }) } },
        $store: { state: { address: 'account' }, commit() {} },
    })
    for (const [key, fn] of Object.entries(component.methods)) state[key] = fn.bind(state)
    for (const [key, fn] of Object.entries(component.computed)) Object.defineProperty(state, key, { get: () => fn.call(state) })
    state.applyVideoInfo({ video_url: 'https://example.com/video.mp4', watch_seconds: 60 })
    const result = (status, watchedMilliseconds, requestId = state.nativeRequestId) =>
        state.handleNativeVideoResult({ detail: { status, requestId, watchedMilliseconds } })
    return { state, sent, posts, navigation, timers, result, component, events, context, session, downloads, copies, toasts, messages, videoPage, body, requests, objectURLs, revokedURLs }
}
const flush = () => new Promise(setImmediate)

// Independently advance the media and monotonic clocks, including when the
// browser suspends all timers between visibility changes.
function htmlPlayback(seconds = 60) {
    const p = page(false)
    const { state, context: { window, document } } = p
    let now = 0
    const intervals = new Map(), listeners = new Map()
    window.performance = { now: () => now }
    let intervalId = 0
    window.setInterval = fn => { intervals.set(++intervalId, fn); return intervalId }
    window.clearInterval = id => intervals.delete(id)
    document.addEventListener = (type, fn) => listeners.set(type, fn)
    document.removeEventListener = (type, fn) => {
        if (listeners.get(type) === fn) listeners.delete(type)
    }
    p.session.set('aix-checkin-video-info', JSON.stringify({ video_url: 'https://example.com/video.mp4', watch_seconds: seconds }))
    p.component.mounted.call(state)
    const video = state.$refs.videoPlayer = {
        currentTime: 0, readyState: 4, paused: false, seeking: false,
        pause() { this.paused = true },
    }
    function advance(mediaMs, elapsedMs, sample = true) {
        video.currentTime += mediaMs / 1000
        now += elapsedMs
        if (sample) for (const fn of intervals.values()) fn()
    }
    function hide(hidden) {
        document.hidden = hidden
        listeners.get('visibilitychange')()
    }
    state.startCountdown()
    return { ...p, video, advance, hide, intervals, listeners }
}

test('H5 counts 60s at 1x even with irregular or delayed timer callbacks', () => {
    for (const [step, delay] of [[100, 0], [100, 10], [100, 25], [100, 50], [100, 80], [500, 300], [3000, 0]]) {
        const p = htmlPlayback()
        for (let i = 1; i * step <= 60000; i++) {
            p.advance(step, step + (i % 2 ? delay : -delay))
            assert.equal(p.state.remainingSeconds, Math.ceil((60000 - i * step) / 1000))
        }
        assert.equal(p.state.canClose, true)
        assert.equal(p.intervals.size, 0)
        assert.deepEqual(p.posts, [])
        p.state.handleClose()
        assert.deepEqual(p.posts, ['/api/sign_logs'])
    }
})

test('H5 limits credit to elapsed time and does not count a frozen frame or a seek', () => {
    const p = htmlPlayback(3)
    p.advance(1000, 900)
    assert.equal(p.state.remainingSeconds, 3)
    p.advance(1000, 1100)
    assert.equal(p.state.remainingSeconds, 1)
    p.advance(0, 30000)
    p.advance(15000, 500)
    p.advance(-17000, 500)
    assert.equal(p.state.canClose, false)
    p.state.handleClose()
    assert.deepEqual(p.posts, [])
    p.advance(1000, 1000)
    assert.equal(p.state.canClose, true)
})

test('H5 cannot spend stalled time on a later jump, even if the video advanced slightly', () => {
    const p = htmlPlayback(5)
    p.advance(1000, 10000)
    p.advance(5000, 100)
    assert.equal(p.state.remainingSeconds, 4)
    p.advance(4000, 4000)
    assert.equal(p.state.canClose, true)
})

test('H5 keeps partial seconds over pauses, waiting, seeking and hidden playback', () => {
    const p = htmlPlayback(2)
    p.advance(400, 400, false)
    p.video.paused = true
    p.state.pauseCountdown()
    p.advance(0, 6000)
    p.video.paused = false
    p.state.startCountdown()
    p.advance(300, 300, false)
    p.video.readyState = 2
    p.state.pauseCountdown()
    p.advance(0, 5000)
    p.video.readyState = 4
    p.state.startCountdown()
    p.advance(300, 300, false)
    p.hide(true)
    assert.equal(p.state.remainingSeconds, 1)
    assert.equal(p.intervals.size, 0)
    p.advance(15000, 15000)
    p.hide(false)
    p.advance(500, 500)
    p.video.seeking = true
    p.video.currentTime += 10
    p.state.pauseCountdown(false)
    p.advance(0, 5000)
    p.video.seeking = false
    p.state.startCountdown()
    p.advance(499, 499)
    assert.equal(p.state.canClose, false)
    p.advance(1, 1)
    assert.equal(p.state.canClose, true)
})

test('H5 resets the sample after unavailable media and cleans up on destruction', () => {
    const p = htmlPlayback(2)
    p.advance(500, 500)
    p.video.readyState = 2
    p.advance(4000, 4000)
    p.video.readyState = 4
    p.advance(3000, 3000)
    p.advance(500, 500)
    assert.equal(p.state.remainingSeconds, 1)
    p.component.beforeDestroy.call(p.state)
    assert.equal(p.listeners.has('visibilitychange'), false)
    assert.equal(p.intervals.size, 0)
    p.advance(5000, 5000)
    assert.equal(p.state.remainingSeconds, 1)
    assert.deepEqual(p.posts, [])
})

test('native request sends source, required seconds and localized labels; ACK clears timeout', () => {
    const p = page()
    assert.equal(p.sent.length, 1)
    assert.equal(p.sent[0].type, 'openCheckinVideo')
    assert.equal(p.sent[0].watchSeconds, 60)
    assert.equal(p.sent[0].labels.close, '关闭视频')
    assert.equal(p.state.useNativeVideo, true)
    assert.equal(p.state.canClose, false)
    p.result('opened')
    assert.equal(p.timers.size, 0)
    assert.equal(p.state.nativeVideoPresented, true)
    p.state.openNativeVideo()
    assert.equal(p.sent.length, 1)
})
test('only matching completion at the required duration submits once and returns home', async () => {
    const p = page()
    const id = p.state.nativeRequestId
    p.result('completed', 60000, 'stale-request')
    assert.equal(p.posts.length, 0)
    p.result('opened')
    p.result('completed', 60000, id)
    p.result('completed', 60000, id)
    await flush()
    assert.deepEqual(p.posts, ['/api/sign_logs'])
    assert.deepEqual(p.navigation, ['/home'])
})
test('short, invalid, failed and cancelled playback never sign in', async () => {
    for (const [status, watched] of [['completed', 59999], ['completed', NaN], ['error', 60000], ['cancelled', 60000]]) {
        const p = page()
        p.result(status, watched)
        await flush()
        assert.deepEqual(p.posts, [])
        assert.equal(p.state.hasVideoError, true)
    }
})
test('native ACK timeout cancels that route; retry ignores its late completion', async () => {
    const p = page()
    const id = p.state.nativeRequestId
    Array.from(p.timers.values())[0]()
    assert.equal(p.state.hasVideoError, true)
    assert.equal(p.sent[1].type, 'cancelCheckinVideo')
    p.state.retryVideo()
    assert.notEqual(p.state.nativeRequestId, id)
    p.result('completed', 60000, id)
    await flush()
    assert.equal(p.posts.length, 0)
})
test('destroyed H5 page cancels native playback and cannot accept a late callback', async () => {
    const p = page()
    const id = p.state.nativeRequestId
    p.component.beforeDestroy.call(p.state)
    assert.equal(p.sent.at(-1).requestId, id)
    assert.equal(p.sent.at(-1).type, 'cancelCheckinVideo')
    p.result('completed', 60000, id)
    await flush()
    assert.equal(p.posts.length, 0)
    assert.equal(p.timers.size, 0)
})
test('ordinary browsers and older Apps retain HTML playback', () => {
    const p = page(false)
    assert.equal(p.state.useNativeVideo, false)
    assert.equal(p.sent.length, 0)
    p.context.window.__FROM_FLUTTER__ = true
    p.context.window.sendMessageToFlutter = () => { throw new Error('legacy app must not open native player') }
    p.state.applyVideoInfo({ video_url: 'https://example.com/video.mp4', watch_seconds: 60 })
    assert.equal(p.state.useNativeVideo, false)
})
test('Vue template compiles and guards native mode from mounting an HTML video', () => {
    const compiler = require('vue-template-compiler')
    const template = compiler.parseComponent(vue).template.content
    assert.deepEqual(compiler.compile(template).errors, [])
    assert.ok(template.includes('v-if="hasVideo && !useNativeVideo"'))
})

test('ordinary browsers and desktop wallet extensions save local Blobs without navigating or signing in', async () => {
    for (const options of [{}, { ethereum: { isMetaMask: true } }, { ethereum: { isTokenPocket: true } }, { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile' }]) {
        const p = page(false, options)
        p.state.remainingSeconds = 37
        const pending = p.state.handleSaveVideo()
        assert.equal(p.state.isWalletBrowser, false)
        assert.equal(p.downloads.length, 0)
        assert.equal(p.state.isPreparingVideoDownload, true)
        p.requests[0].respond()
        await pending
        assert.equal(p.downloads.length, 1)
        assert.equal(p.downloads[0].href, p.objectURLs[0].url)
        assert.equal(p.downloads[0].filename, 'video.mp4')
        assert.equal(p.downloads[0].target, undefined)
        assert.equal(p.downloads[0].container, p.videoPage)
        assert.equal(p.videoPage.children.length, 0)
        assert.equal(p.body.children.length, 0)
        assert.equal(p.copies.length, 0)
        assert.equal(p.state.remainingSeconds, 37)
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
        assert.deepEqual(p.messages, [])
    }
})

test('mobile TokenPocket and MetaMask use copying without downloads or check-in side effects', async () => {
    const environments = [
        { userAgent: 'Mozilla/5.0 (Linux; Android 14) TokenPocket/2.0' },
        { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) TokenPocket' },
        { userAgent: 'Mozilla/5.0 (Linux; Android 14) MetaMaskMobile/7.0' },
        { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) MetaMaskMobile' },
        { userAgent: 'Mozilla/5.0 (Linux; Android 14)', ethereum: { isTokenPocket: true } },
        { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', ethereum: { isMetaMask: true } },
        { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 5, ethereum: { isMetaMask: true } },
        { userAgent: 'Mozilla/5.0 (Linux; Android 14)', ethereum: { providers: [null, {}, { isTokenPocket: true }] } },
    ]
    for (const options of environments) {
        const p = page(false, options)
        p.state.remainingSeconds = 37
        p.state.handleSaveVideo()
        await flush()
        assert.equal(p.state.isWalletBrowser, true)
        assert.equal(p.copies.length, 1)
        assert.equal(p.copies[0].value, 'https://example.com/video.mp4')
        assert.equal(p.copies[0].container, p.videoPage)
        assert.equal(p.downloads.length, 0)
        assert.equal(p.requests.length, 0)
        assert.equal(p.state.remainingSeconds, 37)
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
        assert.deepEqual(p.messages, ['复制成功'])
    }
})

test('late provider injection is handled on initialization events and again at click time', async () => {
    for (const dispatchInitialization of [false, true]) {
        const p = page(false, { userAgent: 'Mozilla/5.0 (Linux; Android 14)' })
        p.session.set('aix-checkin-video-info', JSON.stringify({ video_url: 'https://example.com/video.mp4', watch_seconds: 60 }))
        p.component.mounted.call(p.state)
        assert.equal(p.state.isWalletBrowser, false)
        p.context.window.ethereum = { isMetaMask: true }
        if (dispatchInitialization) {
            p.context.window.dispatchEvent({ type: 'ethereum#initialized' })
            assert.equal(p.state.isWalletBrowser, true)
        }
        p.state.handleSaveVideo()
        await flush()
        assert.equal(p.copies.length, 1)
        assert.equal(p.downloads.length, 0)
        assert.equal(p.requests.length, 0)
        p.component.beforeDestroy.call(p.state)
        assert.equal(p.events.has('ethereum#initialized'), false)
    }
})

test('video URLs retain signed query parameters and resolve relative paths for both actions', async () => {
    const p = page(false)
    const sources = [
        ['https://cdn.example.com/video.mp4?signature=a%2Fb%2Bc&expires=123#part', 'https://cdn.example.com/video.mp4?signature=a%2Fb%2Bc&expires=123#part'],
        ['../media/video.mp4?signature=a%2Fb', 'https://www.aixquant.net/media/video.mp4?signature=a%2Fb'],
        ['//cdn.example.com/video.mp4?signature=a%3D', 'https://cdn.example.com/video.mp4?signature=a%3D'],
    ]
    p.state.remainingSeconds = 37
    for (const [source, expected] of sources) {
        p.state.videoInfo.video_url = source
        assert.equal(p.state.videoLink, expected)
        const pending = p.state.handleSaveVideo()
        assert.equal(p.requests.at(-1).url, expected)
        p.requests.at(-1).respond()
        await pending
        await p.state.copyVideoLink()
        assert.equal(p.downloads.at(-1).href, p.objectURLs.at(-1).url)
        assert.equal(p.copies.at(-1).value, expected)
    }
    assert.equal(p.state.remainingSeconds, 37)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
})

test('empty, malformed and non-HTTP video URLs cannot download or copy', async () => {
    for (const source of ['', '   ', 'http://[', 'javascript:alert(1)', 'data:video/mp4;base64,abc', 'file:///video.mp4', 'blob:https://example.com/id']) {
        const p = page(false)
        p.state.videoInfo.video_url = source
        p.state.handleSaveVideo()
        await p.state.copyVideoLink()
        assert.equal(p.state.videoLink, '')
        assert.equal(p.downloads.length, 0)
        assert.equal(p.requests.length, 0)
        assert.equal(p.copies.length, 0)
        assert.deepEqual(p.toasts, ['视频链接不可用', '视频链接不可用'])
        assert.deepEqual(p.posts, [])
    }
})

test('unsupported APIs and thrown download requests still allow the copy fallback', async () => {
    for (const options of [{ downloadSupported: false }, { xhrSupported: false }, { blobSupported: false }, { requestError: new Error('XHR denied') }, { objectURLError: new Error('Blob denied') }, { downloadError: new Error('blocked') }]) {
        const p = page(false, options)
        p.state.remainingSeconds = 37
        const pending = p.state.handleSaveVideo()
        if (p.requests[0] && p.requests[0].sent) p.requests[0].respond()
        await pending
        assert.deepEqual(p.toasts, ['浏览器未能发起下载，请复制视频链接'])
        assert.equal(p.downloads.length, 0)
        assert.equal(p.videoPage.children.length, 0)
        await p.state.copyVideoLink()
        assert.equal(p.copies.length, 1)
        assert.equal(p.state.remainingSeconds, 37)
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
    }
})

test('clipboard failure opens manual-copy UI and pauses playback without losing viewing progress', async () => {
    const p = page(false, { copyText: () => Promise.reject(new Error('clipboard denied')) })
    let pauses = 0, selections = 0
    p.state.$refs.videoPlayer = { paused: false, pause() { pauses += 1; this.paused = true } }
    p.state.remainingSeconds = 37
    p.state.isPlaying = true
    p.state.countdownTimer = 7
    await p.state.copyVideoLink()
    assert.equal(p.state.showVideoLinkFallback, true)
    assert.equal(p.state.isCopyingVideoLink, false)
    assert.equal(p.state.isPlaying, false)
    assert.equal(p.state.countdownTimer, null)
    assert.equal(p.state.remainingSeconds, 37)
    assert.equal(pauses, 1)
    assert.equal(p.state.videoLink, 'https://example.com/video.mp4')
    p.state.selectVideoLink({ target: { select() { selections += 1 } } })
    assert.equal(selections, 1)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
    assert.deepEqual(p.messages, [])
})

test('copying guards repeated actions until the clipboard settles', async () => {
    let complete
    const p = page(false, { copyText: () => new Promise(resolve => { complete = resolve }) })
    const pending = p.state.copyVideoLink()
    assert.equal(p.state.isCopyingVideoLink, true)
    await p.state.copyVideoLink()
    p.state.handleSaveVideo()
    assert.equal(p.copies.length, 1)
    assert.equal(p.downloads.length, 0)
    assert.equal(p.requests.length, 0)
    complete()
    await pending
    assert.equal(p.state.isCopyingVideoLink, false)
})

test('native playback cannot invoke H5 download or clipboard actions', async () => {
    const p = page(true, { userAgent: 'MetaMaskMobile' })
    p.state.handleSaveVideo()
    await p.state.copyVideoLink()
    assert.equal(p.downloads.length, 0)
    assert.equal(p.requests.length, 0)
    assert.equal(p.copies.length, 0)
    assert.equal(p.sent.length, 1)
    assert.equal(p.sent[0].type, 'openCheckinVideo')
    assert.equal(p.state.remainingSeconds, 60)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
})

test('clipboard callbacks after destruction cannot show UI or mutate page state', async () => {
    for (const failure of [false, true]) {
        let complete, reject
        const p = page(false, { copyText: () => new Promise((resolve, fail) => { complete = resolve; reject = fail }) })
        const pending = p.state.copyVideoLink()
        p.component.beforeDestroy.call(p.state)
        const before = {
            copying: p.state.isCopyingVideoLink,
            fallback: p.state.showVideoLinkFallback,
            remaining: p.state.remainingSeconds,
            playing: p.state.isPlaying,
        }
        if (failure) reject(new Error('late clipboard failure'))
        else complete()
        await pending
        assert.deepEqual({
            copying: p.state.isCopyingVideoLink,
            fallback: p.state.showVideoLinkFallback,
            remaining: p.state.remainingSeconds,
            playing: p.state.isPlaying,
        }, before)
        assert.deepEqual(p.messages, [])
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
    }
})

test('fullscreen copying shows local feedback, replaces its timeout and clears it on destruction', async () => {
    const p = page(false)
    p.state.isFullscreen = true
    await p.state.copyVideoLink()
    assert.equal(p.state.videoLinkCopied, true)
    assert.deepEqual(p.messages, [])
    const firstTimer = p.state.copyFeedbackTimer
    assert.equal(p.timers.size, 1)
    assert.equal(p.timers.has(firstTimer), true)

    await p.state.copyVideoLink()
    assert.equal(p.timers.has(firstTimer), false)
    assert.equal(p.timers.size, 1)
    const timer = p.state.copyFeedbackTimer
    const finishFeedback = p.timers.get(timer)
    p.timers.delete(timer)
    finishFeedback()
    assert.equal(p.state.videoLinkCopied, false)
    assert.equal(p.state.copyFeedbackTimer, null)

    await p.state.copyVideoLink()
    assert.equal(p.timers.size, 1)
    p.component.beforeDestroy.call(p.state)
    assert.equal(p.timers.size, 0)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
})

test('fullscreen requests always use the best available page-container API instead of native video fullscreen', async () => {
    const methods = ['requestFullscreen', 'webkitRequestFullscreen', 'mozRequestFullScreen', 'msRequestFullscreen']
    for (let first = 0; first < methods.length; first += 1) {
        const p = page(false)
        const calls = []
        p.state.$refs.videoPlayer = { webkitEnterFullscreen: () => calls.push('native-video') }
        for (const method of methods.slice(first)) {
            p.videoPage[method] = function () {
                assert.equal(this, p.videoPage)
                calls.push(method)
                return Promise.resolve()
            }
        }
        assert.equal(p.state.hasFullscreenSupport(), true)
        await p.state.toggleFullscreen()
        assert.deepEqual(calls, [methods[first]])
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
    }
})

test('a browser with only native video fullscreen keeps the H5 page and disables the fullscreen control', async () => {
    const p = page(false)
    let nativeCalls = 0
    p.state.$refs.videoPlayer = { webkitEnterFullscreen() { nativeCalls += 1 } }
    p.state.fullscreenSupported = true
    p.state.remainingSeconds = 37
    assert.equal(p.state.hasFullscreenSupport(), false)
    await p.state.toggleFullscreen()
    assert.equal(nativeCalls, 0)
    assert.equal(p.state.fullscreenSupported, false)
    assert.equal(p.state.isFullscreen, false)
    assert.equal(p.state.remainingSeconds, 37)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
})

test('rejected container fullscreen never falls back to native playback or interrupts check-in and copying', async () => {
    const p = page(false)
    let nativeCalls = 0
    p.videoPage.requestFullscreen = () => Promise.reject(new Error('fullscreen denied'))
    p.state.$refs.videoPlayer = { webkitEnterFullscreen() { nativeCalls += 1 } }
    p.state.remainingSeconds = 37
    p.state.isPlaying = true
    await p.state.toggleFullscreen()
    assert.equal(nativeCalls, 0)
    assert.equal(p.state.isFullscreen, false)
    assert.equal(p.state.isPlaying, true)
    assert.equal(p.state.remainingSeconds, 37)
    assert.deepEqual(p.toasts, ['当前浏览器无法全屏，请在页面内观看'])
    await p.state.copyVideoLink()
    assert.equal(p.copies.length, 1)
    assert.equal(p.copies[0].value, 'https://example.com/video.mp4')
    assert.equal(p.state.remainingSeconds, 37)
    assert.deepEqual(p.posts, [])
    assert.deepEqual(p.navigation, [])
})

test('video transfer uses an isolated credential-free GET without business headers', async () => {
    const p = page(false)
    const pending = p.state.handleSaveVideo()
    const request = p.requests[0]
    assert.equal(request.method, 'GET')
    assert.equal(request.url, 'https://example.com/video.mp4')
    assert.equal(request.async, true)
    assert.equal(request.responseType, 'blob')
    assert.equal(request.withCredentials, false)
    assert.deepEqual(request.headers, {})
    assert.equal(request.body, undefined)
    assert.ok(request.timeout > 0 && request.timeout <= 5 * 60 * 1000)
    request.respond()
    await pending
    assert.deepEqual(p.posts, [])
})

test('known and unknown transfer progress do not change playback or claim completion before saving', async () => {
    const p = page(false)
    p.state.remainingSeconds = 37
    p.state.isPlaying = true
    const pending = p.state.handleSaveVideo()
    const request = p.requests[0]
    request.receiveHeaders()
    request.progress(10)
    assert.equal(p.state.videoDownloadProgress, null)
    request.progress(42, 100)
    assert.equal(p.state.videoDownloadProgress, 42)
    request.progress(100, 100)
    assert.equal(p.state.videoDownloadProgress, 99)
    assert.equal(p.downloads.length, 0)
    assert.equal(p.state.isPlaying, true)
    assert.equal(p.state.remainingSeconds, 37)
    request.respond()
    await pending
    assert.equal(p.state.isPreparingVideoDownload, false)
    assert.equal(p.state.videoDownloadProgress, null)
    assert.equal(p.state.videoDownloadReady, true)
    assert.deepEqual(p.messages, [])
    assert.deepEqual(p.posts, [])
})

test('repeat clicks share one transfer and a prepared Blob can be saved again without downloading twice', async () => {
    const p = page(false)
    const first = p.state.handleSaveVideo()
    await p.state.handleSaveVideo()
    assert.equal(p.requests.length, 1)
    p.requests[0].respond()
    await first
    await p.state.handleSaveVideo()
    assert.equal(p.requests.length, 1)
    assert.equal(p.objectURLs.length, 1)
    assert.equal(p.downloads.length, 2)
    assert.equal(p.downloads[0].href, p.downloads[1].href)
    assert.equal(p.revokedURLs.length, 0)
    p.component.beforeDestroy.call(p.state)
    assert.deepEqual(p.revokedURLs, [p.objectURLs[0].url])
})

test('a blocked first save retains its prepared Blob for a later user click', async () => {
    const options = { downloadError: new Error('blocked without user activation') }
    const p = page(false, options)
    const first = p.state.handleSaveVideo()
    p.requests[0].respond()
    await first
    assert.equal(p.downloads.length, 0)
    assert.equal(p.videoPage.children.length, 0)
    assert.equal(p.state.videoDownloadReady, true)
    options.downloadError = null
    await p.state.handleSaveVideo()
    assert.equal(p.requests.length, 1)
    assert.equal(p.downloads.length, 1)
    assert.equal(p.downloads[0].href, p.objectURLs[0].url)
})

test('cancel aborts pending transfer, removes handlers and allows a clean retry', async () => {
    const p = page(false)
    const pending = p.state.handleSaveVideo()
    const request = p.requests[0]
    request.progress(50, 100)
    p.state.cancelVideoDownload()
    await pending
    assert.equal(request.abortCalls, 1)
    for (const event of ['load', 'error', 'abort', 'timeout', 'progress', 'readystatechange']) {
        assert.equal(request['on' + event], null)
    }
    request.respond()
    request.progress(100, 100)
    assert.equal(p.state.isPreparingVideoDownload, false)
    assert.equal(p.state.videoDownloadProgress, null)
    assert.equal(p.downloads.length, 0)
    assert.equal(p.objectURLs.length, 0)
    assert.deepEqual(p.toasts, [])
    const retry = p.state.handleSaveVideo()
    p.requests[1].respond()
    await retry
    assert.equal(p.downloads.length, 1)
    assert.deepEqual(p.posts, [])
})

test('copy fallback cancels a pending transfer and keeps its original signed URL', async () => {
    const p = page(false)
    const source = 'https://cdn.example.com/video.mp4?signature=a%2Fb'
    p.state.videoInfo.video_url = source
    const pending = p.state.handleSaveVideo()
    await p.state.copyVideoLink()
    await pending
    assert.equal(p.requests[0].abortCalls, 1)
    assert.equal(p.copies[0].value, source)
    assert.equal(p.downloads.length, 0)
    assert.deepEqual(p.toasts, [])
})

test('destruction prevents saving both pending responses and responses already queued for continuation', async () => {
    for (const completedBeforeDestroy of [false, true]) {
        const p = page(false)
        const pending = p.state.handleSaveVideo()
        if (completedBeforeDestroy) p.requests[0].respond()
        p.component.beforeDestroy.call(p.state)
        p.requests[0].respond()
        await pending
        await p.state.handleSaveVideo()
        assert.equal(p.requests.length, 1)
        assert.equal(p.downloads.length, 0)
        assert.equal(p.state.videoDownloadReady, false)
        assert.deepEqual(p.revokedURLs, p.objectURLs.map(item => item.url))
        assert.deepEqual(p.toasts, [])
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
    }
})

test('changing video configuration cancels old work and never saves its late response', async () => {
    for (const completedBeforeChange of [false, true]) {
        const p = page(false)
        const pending = p.state.handleSaveVideo()
        if (completedBeforeChange) p.requests[0].respond()
        p.state.applyVideoInfo({ video_url: 'https://example.com/new.mp4', watch_seconds: 60 })
        p.requests[0].respond()
        await pending
        assert.equal(p.downloads.length, 0)
        assert.deepEqual(p.revokedURLs, p.objectURLs.map(item => item.url))
        const next = p.state.handleSaveVideo()
        assert.equal(p.requests[1].url, 'https://example.com/new.mp4')
        p.requests[1].respond()
        await next
        assert.equal(p.downloads.length, 1)
        assert.equal(p.downloads[0].filename, 'new.mp4')
        assert.deepEqual(p.toasts, [])
    }
})

test('a changed source detected after completion releases its Blob instead of saving stale video', async () => {
    const p = page(false)
    const pending = p.state.handleSaveVideo()
    p.state.videoInfo.video_url = 'https://example.com/new.mp4'
    p.requests[0].respond()
    await pending
    assert.equal(p.downloads.length, 0)
    assert.equal(p.state.isPreparingVideoDownload, false)
    assert.deepEqual(p.revokedURLs, [p.objectURLs[0].url])
    assert.deepEqual(p.toasts, [])
})

test('prepared video resources are released once on configuration change or wallet environment change', async () => {
    for (const switchToWallet of [false, true]) {
        const p = page(false, { userAgent: 'Mozilla/5.0 (Linux; Android 14)' })
        const pending = p.state.handleSaveVideo()
        p.requests[0].respond()
        await pending
        if (switchToWallet) {
            p.context.window.ethereum = { isMetaMask: true }
            p.state.updateVideoWalletEnvironment()
        } else {
            p.state.applyVideoInfo({ video_url: 'https://example.com/new.mp4', watch_seconds: 60 })
        }
        assert.equal(p.state.videoDownloadReady, false)
        assert.deepEqual(p.revokedURLs, [p.objectURLs[0].url])
        p.state.clearVideoDownload()
        p.component.beforeDestroy.call(p.state)
        assert.equal(p.revokedURLs.length, 1)
    }
})

test('late wallet injection cancels transfer and changes the next action to copying', async () => {
    const p = page(false, { userAgent: 'Mozilla/5.0 (Linux; Android 14)' })
    const pending = p.state.handleSaveVideo()
    p.context.window.ethereum = { isTokenPocket: true }
    p.state.updateVideoWalletEnvironment()
    p.requests[0].respond()
    await pending
    await p.state.handleSaveVideo()
    await flush()
    assert.equal(p.requests.length, 1)
    assert.equal(p.requests[0].abortCalls, 1)
    assert.equal(p.downloads.length, 0)
    assert.equal(p.copies.length, 1)
    assert.deepEqual(p.toasts, [])
})

const oversized = 64 * 1024 * 1024 + 1
const transferFailures = [
    ['network or CORS error', request => request.fail('error')],
    ['timeout', request => request.fail('timeout')],
    ['HTTP 404', request => request.respond({ status: 404 })],
    ['HTTP 500', request => request.respond({ status: 500 })],
    ['partial HTTP 206 response', request => request.respond({ status: 206 })],
    ['empty file', request => request.respond({ size: 0 })],
    ['HTML error body', request => request.respond({ type: 'text/html' })],
    ['JSON error body', request => request.respond({ type: 'application/json' })],
    ['oversize Content-Length', request => request.receiveHeaders(oversized), true],
    ['oversize progress total', request => request.progress(1, oversized), true],
    ['oversize progress without known total', request => request.progress(oversized), true],
    ['oversize final Blob', request => request.respond({ size: oversized }), true],
]
for (const [name, fail, tooLarge] of transferFailures) {
    test(name + ' leaves copying available without a save or check-in submission', async () => {
        const p = page(false)
        p.state.remainingSeconds = 37
        const pending = p.state.handleSaveVideo()
        fail(p.requests[0])
        await pending
        assert.equal(p.state.isPreparingVideoDownload, false)
        assert.equal(p.state.videoDownloadReady, false)
        assert.equal(p.state.videoDownloadProgress, null)
        assert.equal(p.downloads.length, 0)
        assert.equal(p.objectURLs.length, 0)
        assert.deepEqual(p.toasts, [tooLarge ? '视频文件较大，请复制链接下载' : '浏览器未能发起下载，请复制视频链接'])
        if (tooLarge) assert.equal(p.requests[0].abortCalls, 1)
        await p.state.copyVideoLink()
        assert.equal(p.copies.length, 1)
        assert.equal(p.state.remainingSeconds, 37)
        assert.deepEqual(p.posts, [])
        assert.deepEqual(p.navigation, [])
    })
}

test('CDN generic media types are accepted and filenames do not include signed query parameters', async () => {
    for (const type of ['video/webm', 'application/octet-stream', '']) {
        const p = page(false)
        p.state.videoInfo.video_url = 'https://cdn.example.com/%E8%A7%86%E9%A2%91.webm?secret=signature'
        const pending = p.state.handleSaveVideo()
        p.requests[0].respond({ type })
        await pending
        assert.equal(p.downloads.length, 1)
        assert.equal(p.downloads[0].filename, '视频.webm')
        assert.deepEqual(p.toasts, [])
    }
})
