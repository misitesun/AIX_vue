<template>
    <main ref="videoPage" class="checkin-video-page">
        <!-- 页面内播放；TBS/X5 使用 h5-page 同层模式，其他内核忽略该扩展属性。 -->
        <video
            v-if="hasVideo && !useNativeVideo"
            v-show="!hasVideoError"
            ref="videoPlayer"
            class="checkin-video-player"
            :src="videoInfo.video_url"
            :controls="false"
            loop
            playsinline="true"
            webkit-playsinline="true"
            x5-video-player-type="h5-page"
            preload="auto"
            disablepictureinpicture
            controlslist="nodownload noplaybackrate noremoteplayback"
            @canplay="handleCanPlay"
            @playing="startCountdown"
            @pause="pauseCountdown()"
            @waiting="pauseCountdown()"
            @seeking="pauseCountdown(false)"
            @seeked="startCountdown"
            @error="handleVideoError"
            @webkitbeginfullscreen="syncFullscreenState"
            @webkitendfullscreen="syncFullscreenState"
        ></video>

        <section v-if="useNativeVideo || isLoading || !hasVideo || hasVideoError" class="checkin-video-fallback">
            <p v-if="isLoading || (useNativeVideo && !hasVideoError)">{{ $t('加载中 ...') }}</p>
            <template v-else-if="hasVideoError">
                <p>{{ $t('视频播放失败，请稍后重试') }}</p>
                <button type="button" class="checkin-video-retry" @click="retryVideo">
                    {{ $t('重新播放') }}
                </button>
            </template>
            <p v-else>{{ $t('签到视频暂未配置') }}</p>
        </section>

        <!-- 模块二：视频叠层，保证关闭控件在浅色视频上仍清晰可读。 -->
        <div class="checkin-video-vignette" aria-hidden="true"></div>

        <!-- 下载只属于 H5；钱包直接复制，浏览器始终保留复制备用入口。 -->
        <div v-if="hasVideo && !useNativeVideo" class="checkin-video-actions">
            <button
                type="button"
                class="checkin-video-save"
                :disabled="isCopyingVideoLink || isPreparingVideoDownload"
                @click="handleSaveVideo"
            >
                <img v-if="isWalletBrowser" src="@img/mine-copy-link.svg" alt="" />
                <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span v-if="isWalletBrowser">{{ $t('复制视频链接') }}</span>
                <span v-else-if="isPreparingVideoDownload">
                    {{ $t('准备下载') }}{{ videoDownloadProgress === null ? '…' : ' ' + videoDownloadProgress + '%' }}
                </span>
                <span v-else>{{ $t('下载视频') }}</span>
            </button>
            <button
                v-if="isPreparingVideoDownload"
                type="button"
                class="checkin-video-copy-backup"
                @click="cancelVideoDownload"
            >
                {{ $t('取消下载') }}
            </button>
            <button
                v-if="!isWalletBrowser"
                type="button"
                class="checkin-video-copy-backup"
                :disabled="isCopyingVideoLink"
                @click="copyVideoLink"
            >
                {{ $t('无法下载？复制链接') }}
            </button>
            <p v-if="videoDownloadReady && !isWalletBrowser" class="checkin-video-download-hint" role="status">
                {{ $t('若未开始下载，请再次点击下载视频') }}
            </p>
            <p v-if="videoLinkCopied" class="checkin-video-copy-success" role="status">{{ $t('复制成功') }}</p>
        </div>

        <div class="checkin-video-controls">
            <!-- 到达接口 watch_seconds 后才可关闭；关闭动作触发签到提交。 -->
            <button
                type="button"
                class="checkin-video-close"
                :class="{ 'is-ready': canClose }"
                :aria-label="$t('关闭视频')"
                @click="handleClose"
            >
                <span class="checkin-video-countdown">{{ formattedRemainingSeconds }}</span>
                <span>{{ $t('关闭视频') }}</span>
            </button>

            <!-- 容器全屏可保留签到倒计时、下载与关闭入口。 -->
            <button
                v-if="hasVideo && !hasVideoError && fullscreenSupported"
                type="button"
                class="checkin-video-fullscreen"
                :class="{ 'is-active': isFullscreen }"
                :aria-label="isFullscreen ? $t('退出全屏') : $t('全屏播放')"
                :aria-pressed="String(isFullscreen)"
                :title="isFullscreen ? $t('退出全屏') : $t('全屏播放')"
                @click="toggleFullscreen"
            >
                <span class="checkin-video-fullscreen-icon" aria-hidden="true"></span>
            </button>
        </div>

        <!-- 自动播放被浏览器拦截时，提供无原生控件的继续播放入口。 -->
        <button
            v-if="!useNativeVideo && hasVideo && !hasVideoError && !isPlaying && !canClose"
            type="button"
            class="checkin-video-play"
            :aria-label="$t('观看视频进行打卡')"
            @click="playVideo(true)"
        >
            <img src="@img/home-checkin-play.png" alt="" />
        </button>

        <!-- 不挂载到 body，容器全屏时仍能长按选择并复制。 -->
        <van-popup
            v-if="!useNativeVideo"
            v-model="showVideoLinkFallback"
            class="transfer-popup checkin-video-link-popup"
            round
        >
            <p class="checkin-video-link-title">{{ $t('复制视频链接') }}</p>
            <p class="checkin-video-link-hint">{{ $t('复制失败，请长按下方链接复制') }}</p>
            <textarea
                ref="videoLinkText"
                class="checkin-video-link-text"
                :value="videoLink"
                :aria-label="$t('复制视频链接')"
                readonly
                rows="3"
                @focus="selectVideoLink"
                @click="selectVideoLink"
            ></textarea>
            <button type="button" class="common-btn" @click="showVideoLinkFallback = false">
                {{ $t('关闭') }}
            </button>
        </van-popup>
    </main>
</template>

<script>
import {
    NATIVE_CHECKIN_VIDEO_EVENT,
    supportsNativeCheckinVideo,
    sendNativeCheckinVideo,
    createNativeCheckinRequestId,
} from '@/utils/nativeCheckinVideo'
import {
    isVideoWalletBrowser,
    resolveVideoLink,
    prepareVideoDownload,
    requestVideoDownload,
    releaseVideoDownload,
} from '@/utils/videoDownload'

const CHECKIN_VIDEO_INFO_KEY = 'aix-checkin-video-info'
const CHECKIN_SUCCESS_PENDING_KEY = 'aix-checkin-success-pending'
const CHECKIN_SUCCESS_EVENT = 'aix-checkin-success'
// 循环回到起点时不补算跨越跳转的区间，缩短采样间隔以减少片尾误差。
const WATCH_SAMPLE_MS = 100
const WATCH_TOLERANCE_MS = 250

export default {
    name: 'CheckinVideo',
    data() {
        return {
            videoInfo: {
                video_url: '',
                watch_seconds: 0,
            },
            remainingSeconds: 0,
            isPlaying: false,
            isLoading: true,
            isSubmitting: false,
            hasVideoError: false,
            isPlayPending: false,
            needsUserPlay: false,
            countdownTimer: null,
            fullscreenSupported: false,
            isFullscreen: false,
            useNativeVideo: false,
            nativeRequestId: '',
            nativeVideoPending: false,
            nativeVideoPresented: false,
            nativeOpenTimer: null,
            isWalletBrowser: false,
            isCopyingVideoLink: false,
            showVideoLinkFallback: false,
            videoLinkCopied: false,
            copyFeedbackTimer: null,
            isPreparingVideoDownload: false,
            videoDownloadProgress: null,
            videoDownloadReady: false,
        }
    },
    computed: {
        hasVideo() {
            return Boolean(this.videoInfo.video_url)
        },
        videoLink() {
            return resolveVideoLink(this.videoInfo.video_url)
        },
        // 配置加载完成后，只有倒计时结束（或视频不可用）才允许离开。
        canClose() {
            if (this.useNativeVideo && (this.nativeVideoPending || this.nativeVideoPresented)) return false
            return !this.isLoading && (!this.hasVideo || this.hasVideoError || this.remainingSeconds <= 0)
        },
        formattedRemainingSeconds() {
            return String(Math.max(0, this.remainingSeconds)).padStart(2, '0')
        },
    },
    mounted() {
        this.updateVideoWalletEnvironment()
        window.addEventListener('ethereum#initialized', this.updateVideoWalletEnvironment)
        window.addEventListener(NATIVE_CHECKIN_VIDEO_EVENT, this.handleNativeVideoResult)
        document.addEventListener('visibilitychange', this.handleWatchVisibility)
        this.addFullscreenListeners()
        this.loadVideoInfo()
    },
    beforeDestroy() {
        this._videoDisposed = true
        this.clearVideoDownload()
        if (this.copyFeedbackTimer) window.clearTimeout(this.copyFeedbackTimer)
        window.removeEventListener('ethereum#initialized', this.updateVideoWalletEnvironment)
        window.removeEventListener(NATIVE_CHECKIN_VIDEO_EVENT, this.handleNativeVideoResult)
        document.removeEventListener('visibilitychange', this.handleWatchVisibility)
        this.clearNativeOpenTimer()
        if (this.nativeRequestId && supportsNativeCheckinVideo()) {
            try {
                sendNativeCheckinVideo({ type: 'cancelCheckinVideo', requestId: this.nativeRequestId })
            } catch (error) {
                console.log('[CheckinVideo] 取消原生播放器失败', error)
            }
        }
        this.stopCountdown()
        this.pauseVideo()
        this.exitFullscreen()
        this.removeFullscreenListeners()
    },
    methods: {
        updateVideoWalletEnvironment() {
            this.isWalletBrowser = isVideoWalletBrowser()
            if (this.isWalletBrowser) this.clearVideoDownload()
        },
        async handleSaveVideo() {
            if (this.useNativeVideo || this.isCopyingVideoLink || this.isPreparingVideoDownload || this._videoDisposed) return
            // Provider 可能延后注入，点击时再确认一次，无需连接或授权钱包。
            this.updateVideoWalletEnvironment()
            if (this.isWalletBrowser) {
                this.copyVideoLink()
                return
            }
            if (!this.videoLink) {
                this.$toast(this.$t('视频链接不可用'))
                return
            }
            const source = this.videoLink
            let task = null
            try {
                if (this._preparedVideoDownload && this._preparedVideoDownload.source !== source) {
                    this.clearVideoDownload()
                }
                if (!this._preparedVideoDownload) {
                    this.isPreparingVideoDownload = true
                    this.videoDownloadProgress = null
                    task = prepareVideoDownload(source, progress => {
                        if (!this._videoDisposed && this._videoDownloadTask === task) this.videoDownloadProgress = progress
                    })
                    this._videoDownloadTask = task
                    const prepared = await task.promise
                    if (this._videoDisposed || this._videoDownloadTask !== task || this.videoLink !== source) {
                        releaseVideoDownload(prepared)
                        return
                    }
                    this._preparedVideoDownload = prepared
                    this.videoDownloadReady = true
                }
                // 保留 Blob，异步触发若被浏览器拦截，再次点击可在用户手势内立即保存。
                if (!requestVideoDownload(this._preparedVideoDownload, this.$refs.videoPage)) {
                    throw new Error('Browser download is unsupported')
                }
            } catch (error) {
                if (this._videoDisposed || (task && this._videoDownloadTask !== task)) return
                console.log('[CheckinVideo] 准备或发起浏览器下载失败', error)
                this.$toast(this.$t(error.code === 'TOO_LARGE'
                    ? '视频文件较大，请复制链接下载'
                    : '浏览器未能发起下载，请复制视频链接'))
            } finally {
                if (!task || this._videoDownloadTask === task) {
                    this._videoDownloadTask = null
                    this.isPreparingVideoDownload = false
                    this.videoDownloadProgress = null
                }
            }
        },
        cancelVideoDownload() {
            const task = this._videoDownloadTask
            this._videoDownloadTask = null
            if (task) task.cancel()
            this.isPreparingVideoDownload = false
            this.videoDownloadProgress = null
        },
        clearVideoDownload() {
            this.cancelVideoDownload()
            releaseVideoDownload(this._preparedVideoDownload)
            this._preparedVideoDownload = null
            this.videoDownloadReady = false
        },
        async copyVideoLink() {
            if (this.useNativeVideo || this.isCopyingVideoLink) return
            this.cancelVideoDownload()
            if (!this.videoLink) {
                this.$toast(this.$t('视频链接不可用'))
                return
            }
            this.isCopyingVideoLink = true
            try {
                await this.$copyText(this.videoLink, this.$refs.videoPage)
                if (!this._videoDisposed) {
                    if (this.isFullscreen) {
                        // 全屏子树之外的全局提示不可见，在视频控件内反馈。
                        this.videoLinkCopied = true
                        if (this.copyFeedbackTimer) window.clearTimeout(this.copyFeedbackTimer)
                        this.copyFeedbackTimer = window.setTimeout(() => {
                            this.videoLinkCopied = false
                            this.copyFeedbackTimer = null
                        }, 2000)
                    } else {
                        this.$messageTip.success(this.$t('复制成功'))
                    }
                }
            } catch (error) {
                console.log('[CheckinVideo] 复制视频链接失败', error)
                if (!this._videoDisposed) {
                    this.needsUserPlay = true
                    this.pauseVideo()
                    this.pauseCountdown()
                    this.showVideoLinkFallback = true
                }
            } finally {
                if (!this._videoDisposed) this.isCopyingVideoLink = false
            }
        },
        selectVideoLink(event) {
            event.target.select()
        },
        async loadVideoInfo() {
            const cachedInfo = this.getCachedVideoInfo()
            if (cachedInfo && cachedInfo.video_url) {
                this.applyVideoInfo(cachedInfo)
                return
            }

            try {
                const res = await this.$http.get('/api/sign_logs/info')
                if (res.code == 200 && res.data) {
                    this.applyVideoInfo(res.data)
                    return
                }
            } catch (error) {
                console.log('获取签到视频失败', error)
            }

            this.applyVideoInfo({})
        },
        getCachedVideoInfo() {
            try {
                const raw = sessionStorage.getItem(CHECKIN_VIDEO_INFO_KEY)
                const data = raw ? JSON.parse(raw) : null
                return data && typeof data === 'object' ? data : null
            } catch (error) {
                console.log('读取签到视频配置失败', error)
                return null
            }
        },
        applyVideoInfo(info) {
            this.clearVideoDownload()
            this.stopCountdown()
            this._watchedMs = 0
            this.isPlaying = false
            this.useNativeVideo = supportsNativeCheckinVideo()
            this.videoInfo = {
                video_url: String(info.video_url || ''),
                watch_seconds: Math.max(0, Math.ceil(Number(info.watch_seconds) || 0)),
            }
            this.remainingSeconds = this.videoInfo.watch_seconds
            this.hasVideoError = false
            this.isLoading = false

            if (this.useNativeVideo && this.hasVideo) {
                this.openNativeVideo()
                return
            }

            this.$nextTick(() => {
                this.fullscreenSupported = this.hasFullscreenSupport()
                if (this.hasVideo) this.playVideo()
            })
        },
        openNativeVideo() {
            if (this.nativeVideoPending || this.nativeVideoPresented || !this.hasVideo) return
            this.nativeRequestId = createNativeCheckinRequestId()
            this.nativeVideoPending = true
            this.hasVideoError = false
            // opened 回执用于确认 App 已接收；旧 App 不声明能力，不会进入此流程。
            this.nativeOpenTimer = window.setTimeout(() => {
                if (!this.nativeVideoPending || this._videoDisposed) return
                try {
                    sendNativeCheckinVideo({ type: 'cancelCheckinVideo', requestId: this.nativeRequestId })
                } catch (error) {
                    console.log('[CheckinVideo] 原生播放器应答超时', error)
                }
                this.failNativeVideo()
            }, 10000)
            try {
                sendNativeCheckinVideo({
                    type: 'openCheckinVideo',
                    requestId: this.nativeRequestId,
                    videoUrl: new URL(this.videoInfo.video_url, window.location.href).href,
                    watchSeconds: this.videoInfo.watch_seconds,
                    labels: {
                        close: this.$t('关闭视频'),
                        play: this.$t('观看视频进行打卡'),
                        loading: this.$t('加载中 ...'),
                        error: this.$t('视频播放失败，请稍后重试'),
                        retry: this.$t('重新播放'),
                        watchRequired: this.$t('请完整观看签到视频'),
                    },
                })
            } catch (error) {
                console.log('[CheckinVideo] 打开原生播放器失败', error)
                this.failNativeVideo()
            }
        },
        clearNativeOpenTimer() {
            if (this.nativeOpenTimer) window.clearTimeout(this.nativeOpenTimer)
            this.nativeOpenTimer = null
        },
        failNativeVideo() {
            this.clearNativeOpenTimer()
            this.nativeRequestId = ''
            this.nativeVideoPending = false
            this.nativeVideoPresented = false
            this.hasVideoError = true
            this.$toast(this.$t('视频播放失败，请稍后重试'))
        },
        handleNativeVideoResult(event) {
            const result = event && event.detail
            if (this._videoDisposed || !result || !this.nativeRequestId
                || result.requestId !== this.nativeRequestId) return
            if (result.status === 'opened') {
                this.clearNativeOpenTimer()
                this.nativeVideoPending = false
                this.nativeVideoPresented = true
                return
            }
            if (result.status === 'completed') {
                const watched = Number(result.watchedMilliseconds)
                if (!Number.isFinite(watched) || watched < this.videoInfo.watch_seconds * 1000) {
                    this.failNativeVideo()
                    return
                }
                this.clearNativeOpenTimer()
                // 清除本次请求后再关闭，重复回调或上一轮请求不能再次提交签到。
                this.nativeRequestId = ''
                this.nativeVideoPending = false
                this.nativeVideoPresented = false
                this.remainingSeconds = 0
                this.handleClose()
                return
            }
            if (result.status === 'cancelled') {
                this.clearNativeOpenTimer()
                this.nativeRequestId = ''
                this.nativeVideoPending = false
                this.nativeVideoPresented = false
                this.hasVideoError = true
                this.handleClose()
                return
            }
            if (result.status === 'error') this.failNativeVideo()
        },
        handleCanPlay() {
            if (!this.needsUserPlay) this.playVideo()
        },
        playVideo(fromUser = false) {
            const video = this.$refs.videoPlayer
            if (!video || this.hasVideoError || this.isSubmitting || this.isPlayPending) return
            if (!fromUser && this.needsUserPlay) return
            if (!video.paused && !video.ended) return

            // 默认使用有声播放；若浏览器拦截有声自动播放，会展示播放入口供用户手动开启。
            video.muted = false
            video.defaultMuted = false
            video.volume = 1

            this.needsUserPlay = false
            this.isPlayPending = true
            const attempt = (this._videoPlayAttempt || 0) + 1
            this._videoPlayAttempt = attempt
            try {
                const playPromise = video.play()
                Promise.resolve(playPromise).then(() => {
                    if (!this._videoDisposed && this._videoPlayAttempt === attempt) this.isPlayPending = false
                }, (error) => {
                    if (this._videoDisposed || this._videoPlayAttempt !== attempt) return
                    this.isPlayPending = false
                    this.handlePlayFailure(error)
                })
            } catch (error) {
                this.isPlayPending = false
                this.handlePlayFailure(error)
            }
        },
        handlePlayFailure(error) {
            this.pauseCountdown()
            this.needsUserPlay = true
            // 用户手势限制和 load()/pause() 中断不代表地址失效，保留手动播放入口。
            if (error && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
                console.log('[CheckinVideo] 播放需要用户操作或已被中断', error.name)
                return
            }
            this.handleVideoError(error)
        },
        retryVideo() {
            if (this.useNativeVideo) {
                this.openNativeVideo()
                return
            }
            const video = this.$refs.videoPlayer
            if (!video || this.isPlayPending) return
            this.hasVideoError = false
            this.needsUserPlay = false
            this.pauseCountdown()
            // 在同一次点击中重新加载并播放，保留 WebView 要求的用户手势。
            video.load()
            this.playVideo(true)
        },
        hasFullscreenSupport() {
            const page = this.$refs.videoPage
            const video = this.$refs.videoPlayer
            if (!page || !video) return false

            return Boolean(
                page.requestFullscreen ||
                page.webkitRequestFullscreen ||
                page.mozRequestFullScreen ||
                page.msRequestFullscreen
            )
        },
        addFullscreenListeners() {
            if (typeof document === 'undefined') return
            document.addEventListener('fullscreenchange', this.syncFullscreenState)
            document.addEventListener('webkitfullscreenchange', this.syncFullscreenState)
            document.addEventListener('mozfullscreenchange', this.syncFullscreenState)
            document.addEventListener('MSFullscreenChange', this.syncFullscreenState)
        },
        removeFullscreenListeners() {
            if (typeof document === 'undefined') return
            document.removeEventListener('fullscreenchange', this.syncFullscreenState)
            document.removeEventListener('webkitfullscreenchange', this.syncFullscreenState)
            document.removeEventListener('mozfullscreenchange', this.syncFullscreenState)
            document.removeEventListener('MSFullscreenChange', this.syncFullscreenState)
        },
        getFullscreenElement() {
            if (typeof document === 'undefined') return null
            return document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.mozFullScreenElement ||
                document.msFullscreenElement ||
                null
        },
        syncFullscreenState() {
            const video = this.$refs.videoPlayer
            this.isFullscreen = Boolean(
                this.getFullscreenElement() ||
                (video && video.webkitDisplayingFullscreen)
            )
        },
        async toggleFullscreen() {
            const page = this.$refs.videoPage
            const video = this.$refs.videoPlayer
            if (!page || !video) return

            if (this.isFullscreen || this.getFullscreenElement()) {
                await this.exitFullscreen()
                return
            }

            try {
                let request
                if (page.requestFullscreen) {
                    request = page.requestFullscreen()
                } else if (page.webkitRequestFullscreen) {
                    request = page.webkitRequestFullscreen()
                } else if (page.mozRequestFullScreen) {
                    request = page.mozRequestFullScreen()
                } else if (page.msRequestFullscreen) {
                    request = page.msRequestFullscreen()
                } else {
                    this.fullscreenSupported = false
                    return
                }

                if (request && typeof request.then === 'function') await request
            } catch (error) {
                // 不能降级到 video 自身的系统全屏，否则整套 H5 控件会消失。
                console.log('切换全屏失败', error)
                if (!this._videoDisposed) this.$toast(this.$t('当前浏览器无法全屏，请在页面内观看'))
            }
        },
        async exitFullscreen() {
            if (typeof document === 'undefined') return

            const video = this.$refs.videoPlayer
            if (!this.isFullscreen && !this.getFullscreenElement() && !(video && video.webkitDisplayingFullscreen)) return

            try {
                let request
                if (document.exitFullscreen) {
                    request = document.exitFullscreen()
                } else if (video && video.webkitExitFullscreen) {
                    video.webkitExitFullscreen()
                    this.isFullscreen = false
                    return
                } else if (document.webkitExitFullscreen) {
                    request = document.webkitExitFullscreen()
                } else if (document.mozCancelFullScreen) {
                    request = document.mozCancelFullScreen()
                } else if (document.msExitFullscreen) {
                    request = document.msExitFullscreen()
                }

                if (request && typeof request.then === 'function') await request
            } catch (error) {
                try {
                    if (video && video.webkitExitFullscreen) {
                        video.webkitExitFullscreen()
                        this.isFullscreen = false
                        return
                    }
                } catch (fallbackError) {
                    console.log('退出原生视频全屏失败', fallbackError)
                }
                console.log('退出全屏失败', error)
            }
        },
        // 定时器只采样。每段连续播放都从同一起点计算，回调延迟不会少扣整秒。
        startCountdown() {
            const video = this.$refs.videoPlayer
            if (this._videoDisposed || this.useNativeVideo || !video || video.paused || video.seeking || this.hasVideoError) return
            this.isPlaying = true
            if (document.hidden || this.isSubmitting || this.remainingSeconds <= 0 || this.countdownTimer !== null) return
            this._watchSegment = null
            this.updateCountdown()
            this.countdownTimer = window.setInterval(this.updateCountdown, WATCH_SAMPLE_MS)
        },
        updateCountdown() {
            const video = this.$refs.videoPlayer
            if (!this.isPlaying || this.isSubmitting || !video || video.paused
                || video.seeking || video.readyState < 3 || document.hidden) {
                this._watchSegment = null
                return
            }
            this.recordWatchProgress(video)
            if (this.remainingSeconds === 0) this.stopCountdown()
        },
        startWatchSegment(position, tick) {
            this._watchSegment = { base: this._watchedMs, position, tick, lastPosition: position, lastTick: tick }
        },
        recordWatchProgress(video) {
            if (!Number.isFinite(video.currentTime)) {
                this._watchSegment = null
                return
            }
            // 秒转毫秒，保留微秒精度，避免多次暂停累积取整误差。
            const position = Math.round(video.currentTime * 1e6) / 1000
            const tick = window.performance.now()
            const segment = this._watchSegment
            if (!segment) return this.startWatchSegment(position, tick)
            const media = position - segment.position
            const elapsed = tick - segment.tick
            // 循环、跳播和停帧只重设起点，已累计的不足一秒部分仍然保留。
            if (position < segment.lastPosition || tick < segment.lastTick
                || media > elapsed + WATCH_TOLERANCE_MS
                || (position === segment.lastPosition && tick - segment.lastTick > WATCH_TOLERANCE_MS)) {
                return this.startWatchSegment(position, tick)
            }
            if (position === segment.lastPosition) return
            segment.lastPosition = position
            segment.lastTick = tick
            const required = this.videoInfo.watch_seconds * 1000
            this._watchedMs = Math.min(required, segment.base + Math.min(media, elapsed))
            this.remainingSeconds = Math.ceil((required - this._watchedMs) / 1000)
            // 进度落后一整秒后重新取起点，避免卡顿时间被后续跳播抵扣。
            if (elapsed - media >= 1000) this.startWatchSegment(position, tick)
        },
        handleWatchVisibility() {
            if (document.hidden) {
                this.stopCountdown(true)
            } else if (this.isPlaying) {
                this.startCountdown()
            }
        },
        pauseCountdown(settle = true) {
            this.isPlaying = false
            this.stopCountdown(settle)
        },
        stopCountdown(settle = false) {
            if (this.countdownTimer === null) return
            window.clearInterval(this.countdownTimer)
            this.countdownTimer = null
            const video = this.$refs.videoPlayer
            if (settle && this._watchSegment && video && !video.seeking && !this.hasVideoError) {
                this.recordWatchProgress(video)
            }
            this._watchSegment = null
        },
        // 仅在用户结束观看并关闭页面时提交签到；请求不会阻塞页面返回。
        async submitCheckinOnClose() {
            if (this.isSubmitting || !this.hasVideo || this.hasVideoError) return

            this.isSubmitting = true
            try {
                const res = await this.$http.post('/api/sign_logs')
                if (res.code != 200) return

                this.$store.commit('setCheckedIn', {
                    date: this.getTodayKey(),
                    address: this.$store.state.address || '',
                })
                try {
                    sessionStorage.setItem(CHECKIN_SUCCESS_PENDING_KEY, '1')
                } catch (error) {
                    console.log('缓存签到成功状态失败', error)
                }
                // 返回页已加载或即将加载时，都能通过事件恢复签到成功弹窗。
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new Event(CHECKIN_SUCCESS_EVENT))
                }
            } catch (error) {
                console.log('提交签到失败', error)
            } finally {
                this.isSubmitting = false
            }
        },
        handleVideoError(error) {
            const video = this.$refs.videoPlayer
            const mediaError = video && video.error
            console.log('[CheckinVideo] 签到视频加载失败 ' + JSON.stringify({
                code: mediaError ? mediaError.code : null,
                message: mediaError ? mediaError.message : String(error && error.message || ''),
                currentSrc: video && video.currentSrc,
                currentTime: video && video.currentTime,
                readyState: video && video.readyState,
                networkState: video && video.networkState,
            }))
            this.isPlayPending = false
            this.hasVideoError = true
            this.pauseCountdown()
            this.$toast(this.$t('视频播放失败，请稍后重试'))
        },
        handleClose() {
            if (!this.canClose) {
                this.$toast(this.$t('请完整观看签到视频'))
                return
            }

            this.stopCountdown()
            this.pauseVideo()
            this.exitFullscreen()
            try {
                sessionStorage.removeItem(CHECKIN_VIDEO_INFO_KEY)
            } catch (error) {
                console.log('清理签到视频配置失败', error)
            }

            // 不等待接口结果，始终正常退出视频页；成功时由事件恢复成功弹窗。
            this.submitCheckinOnClose()
            this.returnToPreviousPage()
        },
        returnToPreviousPage() {
            const returnTo = String(this.$route.query.returnTo || '')
            if (returnTo.indexOf('/') === 0 && returnTo.indexOf('//') !== 0) {
                this.$router.replace(returnTo)
                return
            }
            this.$router.replace({ name: 'index' })
        },
        pauseVideo() {
            const video = this.$refs.videoPlayer
            if (video && !video.paused) video.pause()
        },
        getTodayKey() {
            const date = new Date()
            const year = date.getFullYear()
            const month = String(date.getMonth() + 1).padStart(2, '0')
            const day = String(date.getDate()).padStart(2, '0')
            return year + '-' + month + '-' + day
        },
    },
}
</script>

<style scoped lang="less">
// 独立签到视频页：视频上叠放下载、全屏和关闭控件。
.checkin-video-page {
    position: relative;
    isolation: isolate;
    width: 750px;
    height: 1624px;
    min-height: 100vh;
    margin: 0 auto;
    overflow: hidden;
    background: #01050C;

    &:fullscreen,
    &:-webkit-full-screen,
    &:-moz-full-screen,
    &:-ms-fullscreen {
        width: 100%;
        height: 100%;
        min-height: 100%;
        margin: 0;

        .checkin-video-player,
        .checkin-video-fallback {
            width: 100%;
            height: 100%;
            min-height: 100%;
        }
    }

    .checkin-video-player,
    .checkin-video-fallback {
        position: absolute;
        inset: 0;
        display: block;
        width: 750px;
        height: 1624px;
        min-height: 100vh;
        background: #01050C;
    }

    .checkin-video-player {
        z-index: 0;
        // 播放操作使用自定义按钮，避免点击视频触发浏览器的原生播放操作。
        pointer-events: none;
        object-fit: cover;
        object-position: center;
    }

    .checkin-video-fallback {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 24px;
        color: rgba(255, 255, 255, 0.72);
        font-size: 28px;

        p {
            position: relative;
            z-index: 1;
            margin: 0;
        }

        .checkin-video-retry {
            position: relative;
            z-index: 2;
            padding: 14px 30px;
            border: 1px solid rgba(255, 255, 255, 0.28);
            border-radius: 999px;
            color: #FFFFFF;
            font: inherit;
            background: rgba(255, 255, 255, 0.1);
        }
    }

    .checkin-video-vignette {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(1, 5, 12, 0.46) 0%, rgba(1, 5, 12, 0) 20%, rgba(1, 5, 12, 0) 72%, rgba(1, 5, 12, 0.28) 100%);
    }

    .checkin-video-actions {
        position: absolute;
        top: 30px;
        top: calc(30px + env(safe-area-inset-top, 0px));
        left: 30px;
        z-index: 3;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        max-width: 300px;

        button {
            max-width: 100%;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 28px;
            color: #FFFFFF;
            background: rgba(0, 0, 0, 0.35);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            overflow-wrap: break-word;

            &:active {
                transform: scale(0.96);
            }

            &:disabled {
                opacity: 0.6;
            }
        }

        .checkin-video-save {
            display: flex;
            align-items: center;
            min-height: 56px;
            padding: 12px 20px;
            font-size: 24px;
            line-height: 1.35;
            text-align: left;

            img,
            svg {
                flex: 0 0 26px;
                width: 26px;
                height: 26px;
                margin-right: 10px;
            }

            span {
                min-width: 0;
            }
        }

        .checkin-video-copy-backup {
            margin-top: 12px;
            padding: 10px 16px;
            font-size: 20px;
            line-height: 1.4;
            text-align: left;
        }

        .checkin-video-download-hint,
        .checkin-video-copy-success {
            margin: 12px 0 0;
            padding: 10px 16px;
            border-radius: 20px;
            color: #FFFFFF;
            background: rgba(0, 0, 0, 0.6);
            font-size: 24px;
            line-height: 1.4;
        }
    }

    .checkin-video-link-popup {
        width: 630px;
        max-width: 90%;
        box-sizing: border-box;
        padding: 32px;

        .checkin-video-link-title {
            margin: 0 0 20px;
            font-size: 30px;
            color: #FFFFFF;
        }

        .checkin-video-link-hint {
            margin: 0 0 24px;
            font-size: 24px;
            line-height: 1.5;
            color: rgba(255, 255, 255, 0.72);
        }

        .checkin-video-link-text {
            width: 100%;
            box-sizing: border-box;
            padding: 20px;
            border: 1px solid rgba(255, 255, 255, 0.24);
            border-radius: 16px;
            font-size: 24px;
            line-height: 1.5;
            color: #FFFFFF;
            background: rgba(255, 255, 255, 0.08);
            resize: none;
            user-select: text;
            -webkit-user-select: text;
            -webkit-touch-callout: default;
        }

        .common-btn {
            width: 100%;
            margin-top: 28px;
            padding: 20px;
            border: 0;
            font-size: 28px;
            line-height: 1.4;
        }
    }

    .checkin-video-controls {
        position: absolute;
        top: 30px;
        top: calc(30px + env(safe-area-inset-top, 0px));
        right: 30px;
        z-index: 3;
        display: flex;
        flex-direction: row-reverse;
        align-items: flex-start;
        gap: 14px;
        max-width: calc(100% - 370px);

        .checkin-video-fullscreen {
            display: inline-flex;
            flex: 0 0 56px;
            align-items: center;
            justify-content: center;
            width: 56px;
            height: 56px;
            margin: 0;
            padding: 0;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 50%;
            outline: 0;
            background: rgba(0, 0, 0, 0.22);
            box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            transition: transform 0.16s ease, background 0.16s ease;

            &:active {
                transform: scale(0.92);
            }

            &.is-active {
                background: rgba(41, 117, 255, 0.42);
            }

            .checkin-video-fullscreen-icon {
                width: 24px;
                height: 24px;
                background:
                    linear-gradient(#FFFFFF, #FFFFFF) left top / 10px 3px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) left top / 3px 10px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) right top / 10px 3px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) right top / 3px 10px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) left bottom / 10px 3px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) left bottom / 3px 10px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) right bottom / 10px 3px no-repeat,
                    linear-gradient(#FFFFFF, #FFFFFF) right bottom / 3px 10px no-repeat;
            }
        }

        .checkin-video-close {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            min-width: 170px;
            max-width: calc(100% - 70px);
            min-height: 56px;
            margin: 0;
            padding: 12px 22px;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 999px;
            outline: 0;
            color: #FFFFFF;
            font-size: 24px;
            font-weight: 400;
            line-height: 1.3;
            background: rgba(0, 0, 0, 0.22);
            box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);

            &.is-ready {
                border-color: rgba(255, 255, 255, 0.28);
                background: rgba(0, 0, 0, 0.34);
            }

            .checkin-video-countdown {
                flex-shrink: 0;
                min-width: 30px;
                font-variant-numeric: tabular-nums;
            }
        }
    }

    .checkin-video-play {
        position: absolute;
        top: 50%;
        left: 50%;
        z-index: 2;
        width: 120px;
        height: 120px;
        margin: -60px 0 0 -60px;
        padding: 0;
        border: 0;
        outline: 0;
        background: transparent;

        img {
            display: block;
            width: 120px;
            height: 120px;
            object-fit: cover;
        }
    }
}
</style>
