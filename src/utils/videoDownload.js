// 钱包内置浏览器走复制链接；桌面仅安装钱包扩展仍使用浏览器下载。
export function isVideoWalletBrowser() {
    if (typeof window === 'undefined') return false
    const nav = window.navigator || {}
    const userAgent = nav.userAgent || ''
    if (/TokenPocket|MetaMaskMobile|MetaMaskBrowser/i.test(userAgent)) return true

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)
        || (/Macintosh/i.test(userAgent) && nav.maxTouchPoints > 1)
    const ethereum = window.ethereum
    if (!isMobile || !ethereum) return false
    const providers = [ethereum].concat(Array.isArray(ethereum.providers) ? ethereum.providers : [])
    return providers.some(provider => provider && (provider.isTokenPocket || provider.isMetaMask))
}

// 保留签名查询参数，并把相对路径转成可在其他浏览器打开的完整地址。
export function resolveVideoLink(source) {
    if (typeof window === 'undefined' || typeof source !== 'string' || !source.trim()) return ''
    try {
        const url = new URL(source, window.location.href)
        return /^https?:$/.test(url.protocol) ? url.href : ''
    } catch (error) {
        return ''
    }
}

// Blob 方案需要先读取完整文件，限制内存占用；更大的视频保留原链接下载。
const MAX_VIDEO_DOWNLOAD_BYTES = 64 * 1024 * 1024

function downloadError(code) {
    const error = new Error('Video download: ' + code)
    error.code = code
    return error
}

function videoFilename(url) {
    try {
        const name = decodeURIComponent(new URL(url).pathname.split('/').pop())
            .replace(/[\\/\u0000-\u001f\u007f]/g, '_')
        if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(name)) return name
    } catch (error) {
        // URL 文件名不可用时，使用稳定的 MP4 文件名。
    }
    return 'checkin-video.mp4'
}

export function prepareVideoDownload(url, onProgress) {
    if (!window.XMLHttpRequest || !window.URL || !window.URL.createObjectURL
        || !window.URL.revokeObjectURL || !('download' in document.createElement('a'))) {
        throw downloadError('UNSUPPORTED')
    }

    // CDN 文件请求不走业务 axios，避免向资源域名发送登录 token/address 等请求头。
    const request = new window.XMLHttpRequest()
    let settled = false
    let rejectDownload
    const promise = new Promise((resolve, reject) => {
        const cleanup = () => {
            request.onload = request.onerror = request.onabort = request.ontimeout = null
            request.onprogress = request.onreadystatechange = null
        }
        rejectDownload = error => {
            if (settled) return
            settled = true
            cleanup()
            reject(error)
        }
        const rejectLargeFile = () => {
            rejectDownload(downloadError('TOO_LARGE'))
            request.abort()
        }

        try {
            request.open('GET', url, true)
            request.responseType = 'blob'
            request.withCredentials = false
            request.timeout = 5 * 60 * 1000
            request.onreadystatechange = () => {
                if (request.readyState !== 2) return
                const size = Number(request.getResponseHeader('Content-Length'))
                if (size > MAX_VIDEO_DOWNLOAD_BYTES) rejectLargeFile()
            }
            request.onprogress = event => {
                if (event.loaded > MAX_VIDEO_DOWNLOAD_BYTES
                    || (event.lengthComputable && event.total > MAX_VIDEO_DOWNLOAD_BYTES)) {
                    rejectLargeFile()
                    return
                }
                if (onProgress) {
                    onProgress(event.lengthComputable && event.total > 0
                        ? Math.min(99, Math.floor(event.loaded / event.total * 100)) : null)
                }
            }
            request.onerror = () => rejectDownload(downloadError('NETWORK_ERROR'))
            request.ontimeout = () => rejectDownload(downloadError('TIMEOUT'))
            request.onabort = () => rejectDownload(downloadError('ABORTED'))
            request.onload = () => {
                // 完整文件请求不接受 206 分段响应，避免保存不完整的视频。
                if (request.status !== 200) {
                    rejectDownload(downloadError('HTTP_ERROR'))
                    return
                }
                const blob = request.response
                if (!blob || !blob.size || (blob.type
                    && !/^(video\/|application\/octet-stream(?:;|$))/i.test(blob.type))) {
                    rejectDownload(downloadError('INVALID_VIDEO'))
                    return
                }
                if (blob.size > MAX_VIDEO_DOWNLOAD_BYTES) {
                    rejectLargeFile()
                    return
                }
                try {
                    const prepared = {
                        url: window.URL.createObjectURL(blob),
                        filename: videoFilename(url),
                        source: url,
                    }
                    settled = true
                    cleanup()
                    resolve(prepared)
                } catch (error) {
                    rejectDownload(error)
                }
            }
            request.send()
        } catch (error) {
            rejectDownload(error)
        }
    })
    return {
        promise,
        cancel() {
            if (settled) return
            rejectDownload(downloadError('ABORTED'))
            request.abort()
        },
    }
}

// 本地 Blob URL 支持 download，无需跳转到跨域视频的播放页。
// click() 只表示发起保存，不能据此判断浏览器已经下载完成。
export function requestVideoDownload(prepared, container) {
    const link = document.createElement('a')
    if (!prepared || !/^blob:/.test(prepared.url) || !('download' in link)) return false
    link.href = prepared.url
    link.download = prepared.filename
    link.style.display = 'none'
    try {
        (container || document.body).appendChild(link)
        link.click()
        return true
    } finally {
        if (link.parentNode) link.parentNode.removeChild(link)
    }
}

export function releaseVideoDownload(prepared) {
    if (prepared) window.URL.revokeObjectURL(prepared.url)
}
