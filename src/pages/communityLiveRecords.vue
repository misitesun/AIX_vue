<template>
    <div class="live-records-page">
        <van-nav-bar
            :title="$t('申请记录')"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="live-records-back" src="@img/community/review-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <div class="live-records-tabs" role="tablist" :aria-label="$t('申请记录')">
            <button
                v-for="tab in statusTabs"
                :key="tab.value"
                type="button"
                role="tab"
                :aria-selected="String(activeStatus === tab.value)"
                :class="{ active: activeStatus === tab.value }"
                @click="changeStatus(tab.value)"
            >
                {{ $t(tab.label) }}
            </button>
        </div>

        <mescroll-vue
            class="live-records-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescrollInit"
        >
            <main class="live-records-content" role="tabpanel">
                <article v-for="record in records" :key="record.id" class="live-record">
                    <header class="live-record-header">
                        <div class="live-record-heading">
                            <h2>{{ record.title }}</h2>
                            <div v-if="levelBadges[record.level]" class="live-role-badge df-aic">
                                <img :src="levelBadges[record.level].image" alt="" />
                                <span>{{ $t(levelBadges[record.level].label) }}</span>
                            </div>
                        </div>
                        <p>{{ formatDate(record.created_at, true) }}</p>
                    </header>

                    <dl class="live-record-metadata">
                        <div>
                            <dt>{{ $t('微信ID') }}</dt>
                            <dd class="record-wechat">{{ record.wechat || '--' }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('直播时间') }}</dt>
                            <dd>{{ formatDate(record.start_at) }} - {{ formatDate(record.end_at) }}</dd>
                        </div>
                        <template v-if="record.status === 1">
                            <div>
                                <dt>{{ $t('开播二维码') }}</dt>
                                <dd>
                                    <button
                                        v-if="record.host_qr"
                                        type="button"
                                        class="live-qr-preview"
                                        :aria-label="$t('查看开播二维码')"
                                        @click="openQrPreview(record.host_qr)"
                                    >
                                        <img :src="record.host_qr" alt="" />
                                    </button>
                                    <span v-else>--</span>
                                </dd>
                            </div>
                            <div>
                                <dt>{{ $t('开播链接') }}</dt>
                                <dd>
                                    <a v-if="isHttpLink(record.host_link)" :href="record.host_link" target="_blank" rel="noopener noreferrer">
                                        {{ record.host_link }}
                                    </a>
                                    <span v-else>--</span>
                                </dd>
                            </div>
                        </template>
                        <div v-if="record.status === 2">
                            <dt>{{ $t('驳回原因') }}</dt>
                            <dd class="record-reason">{{ record.reject_reason || '--' }}</dd>
                        </div>
                    </dl>
                </article>
                <no-data v-if="hasLoaded && !records.length" />
            </main>
        </mescroll-vue>

        <van-image-preview v-model="showQrPreview" :images="qrPreviewImages" :show-index="false" closeable />
    </div>
</template>

<script>
import directorBadge from '@img/community/live-record-director.png'
import councilBadge from '@img/community/live-record-council.png'
import communityBadge from '@img/community/live-record-community.png'

const statusTabs = [
    { value: 0, label: '审核中' },
    { value: 1, label: '已通过' },
    { value: 2, label: '已驳回' },
]

const levelBadges = {
    1: { label: '社区直播', image: communityBadge },
    2: { label: '理事直播', image: councilBadge },
    3: { label: '董事直播', image: directorBadge },
}

export default {
    name: 'CommunityLiveRecords',
    props: {
        endpoint: {
            type: String,
            required: true,
        },
    },
    data() {
        return {
            activeStatus: 0,
            statusTabs,
            levelBadges,
            records: [],
            hasLoaded: false,
            mescroll: null,
            listRequest: null,
            loadedTrainings: [],
            nextTrainingPage: 1,
            hasMoreTrainings: true,
            mescrollDown: {
                textInOffset: this.$t('下拉刷新'),
                textOutOffset: this.$t('释放更新'),
                textLoading: this.$t('加载中 ...'),
            },
            mescrollUp: {
                callback: this.upCallback,
                page: { num: 0, size: 10 },
                noMoreSize: 5,
                htmlLoading: `<p class="upwarp-progress mescroll-rotate"></p><p class="upwarp-tip">${this.$t('加载中 ...')}</p>`,
                htmlNodata: `<p class="upwarp-nodata">${this.$t('没有更多了')}</p>`,
                empty: { use: false },
            },
            showQrPreview: false,
            qrPreviewImages: [],
        }
    },
    beforeDestroy() {
        this.listRequest?.abort()
        if (this.mescroll) {
            this.mescroll.destroy()
            this.mescroll = null
        }
    },
    methods: {
        mescrollInit(mescroll) {
            this.mescroll = mescroll
        },
        changeStatus(status) {
            if (status === this.activeStatus) return
            this.activeStatus = status
            this.records = []
            this.hasLoaded = false
            if (this.mescroll) {
                this.mescroll.setScrollTop(0)
                this.mescroll.resetUpScroll()
            }
        },
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            this.listRequest?.abort()
            const request = new AbortController()
            this.listRequest = request
            const currentPage = page.num
            const pageSize = page.size
            const limit = currentPage * pageSize
            const status = this.activeStatus
            const refreshing = currentPage === 1 && mescroll.isDownScrolling
            const trainings = refreshing ? [] : this.loadedTrainings.slice()
            const matching = trainings.filter(item => item.status === status)
            const loadedIds = new Set(trainings.map(item => item.id))
            let nextPage = refreshing ? 1 : this.nextTrainingPage
            let hasMore = refreshing || this.hasMoreTrainings
            try {
                // 接口按全部状态分页，继续读取到当前状态够一页，或确认服务端已到底。
                while (matching.length < limit && hasMore) {
                    const res = await this.$http.get(this.endpoint, {
                        page_no: nextPage,
                        page_size: pageSize,
                    }, { signal: request.signal })
                    if (request.signal.aborted || this.mescroll !== mescroll) return
                    const list = res.data?.trainings
                    if (res.code !== 200 || !Array.isArray(list)) {
                        throw new Error('直播申请记录响应格式不匹配')
                    }

                    const previousCount = trainings.length
                    for (const item of list) {
                        if (loadedIds.has(item.id)) continue
                        loadedIds.add(item.id)
                        trainings.push(item)
                        if (item.status === status) matching.push(item)
                    }
                    hasMore = list.length >= pageSize
                    if (hasMore && trainings.length === previousCount) {
                        throw new Error('直播申请记录返回了重复的分页')
                    }
                    nextPage += 1
                }

                this.loadedTrainings = trainings
                this.nextTrainingPage = nextPage
                this.hasMoreTrainings = hasMore
                this.records = matching.slice(0, limit)
                this.hasLoaded = true
                await this.$nextTick()
                if (!request.signal.aborted && this.mescroll === mescroll) {
                    const pageCount = Math.max(0, this.records.length - (currentPage - 1) * pageSize)
                    mescroll.endSuccess(pageCount, hasMore || matching.length > limit)
                }
            } catch (error) {
                if (this.mescroll !== mescroll || request.signal.aborted) return
                console.log('直播申请记录加载失败', error?.status || error?.message)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.listRequest === request) this.listRequest = null
            }
        },
        formatDate(value, full = false) {
            if (!value) return '--'
            const parts = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})(:\d{2})?/.exec(value)
            if (!parts) return value
            const [, year, month, day, time, seconds = ''] = parts
            return full ? `${year}.${month}.${day} ${time}${seconds}` : `${month}/${day} ${time}`
        },
        isHttpLink(value) {
            return /^https?:\/\//i.test(value || '')
        },
        openQrPreview(image) {
            this.qrPreviewImages = [image]
            this.showQrPreview = true
        },
    },
}
</script>

<style scoped lang="less">
.live-records-page {
    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C;
    color: var(--app-text);

    /deep/ .van-nav-bar {
        left: 50%;
        width: 750px;
        max-width: 100%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.6) !important;
        backdrop-filter: none !important;

        .van-nav-bar__content {
            height: 108px;
        }

        .van-nav-bar__title {
            font-size: 32px;
            font-weight: 600;
            line-height: 45px;
        }

        .van-nav-bar__left {
            left: 30px;
            padding: 0;
        }
    }

    .live-records-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .live-records-tabs,
    .live-records-scroll {
        position: fixed;
        left: 50%;
        width: 750px;
        max-width: 100%;
        transform: translateX(-50%);
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .live-records-tabs {
        z-index: 2;
        top: 108px;
        display: flex;
        gap: 12px;
        padding: 20px 30px 0;
        overflow-x: auto;

        button {
            flex: 0 0 auto;
            height: 59px;
            padding: 0 20px;
            border: 0;
            border-radius: 999px;
            background: var(--app-border);
            color: var(--app-text);
            font: inherit;
            font-size: 28px;
            line-height: 39px;
            white-space: nowrap;

            &.active {
                background: var(--app-primary);
                font-weight: 500;
            }
        }
    }

    .live-records-scroll {
        top: 187px;
        bottom: 0;
        height: auto;

        .live-records-content {
            min-height: calc(var(--app-viewport-height, 100vh) - 187px + 4px);
            padding: 30px 30px calc(30px + env(safe-area-inset-bottom, 0px));
        }
    }

    .live-record {
        margin-bottom: 20px;
        padding: 30px;
        border-radius: 32px;
        background: var(--app-surface);

        &:last-child {
            margin-bottom: 0;
        }

        .live-record-heading {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 12px;

            h2 {
                min-width: 0;
                margin: 0;
                font-size: 28px;
                font-weight: 600;
                line-height: 42px;
                overflow-wrap: anywhere;
            }
        }

        .live-role-badge {
            flex: 0 1 auto;
            gap: 8px;
            margin-top: -7px;
            padding: 8px 20px 8px 12px;
            border-radius: 999px;
            background: var(--app-surface);
            box-shadow: inset 0 0 0 1px var(--app-surface);
            font-size: 24px;
            font-weight: 700;
            line-height: 34px;

            img {
                flex: 0 0 auto;
                width: 40px;
                height: 40px;
            }
        }

        .live-record-header p {
            margin: 5px 0 0;
            color: var(--app-text-muted);
            font-size: 24px;
            line-height: 34px;
        }

        .live-record-metadata {
            display: grid;
            gap: 20px;
            margin: 28px 0 0;
            padding-top: 28px;
            border-top: 1px solid rgba(255, 255, 255, 0.12);
            color: var(--app-text-muted);
            font-size: 24px;
            line-height: 36px;

            div {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 16px;
            }

            dt {
                flex: 0 0 auto;
            }

            dd {
                min-width: 0;
                margin: 0;
                text-align: right;
                overflow-wrap: anywhere;
            }

            a {
                color: var(--app-primary-light);
                text-decoration: underline;
            }

            .record-wechat {
                color: var(--app-text);
            }

            .record-reason {
                color: #FF2D2D;
            }

            .live-qr-preview {
                display: block;
                width: 60px;
                height: 60px;
                padding: 0;
                overflow: hidden;
                border: 0;
                border-radius: 6px;
                background: #fff;

                img {
                    display: block;
                    width: 100%;
                    height: 100%;
                }
            }
        }
    }
}
</style>
