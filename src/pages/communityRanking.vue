<template>
    <div class="community-rankings" :class="{ 'has-current-community': currentCommunity }">
        <van-nav-bar
            :title="$t('业绩排行榜')"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="rankings-back" src="@img/community/ranking-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <mescroll-vue
            class="rankings-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescrollInit"
        >
            <main class="rankings-content">
                <img class="rankings-hero" src="@img/community/ranking-hero.png" alt="" />

                <section class="rankings-table" role="table" :aria-label="$t('业绩排行榜')">
                    <div class="ranking-grid rankings-heading" role="row">
                        <span class="ranking-position" role="columnheader">{{ $t('排行') }}</span>
                        <span role="columnheader">{{ $t('社区') }}</span>
                        <span role="columnheader">{{ $t('人数') }}</span>
                        <span class="ranking-performance" role="columnheader">{{ $t('社区业绩(USDT)') }}</span>
                    </div>
                    <div class="ranking-rows" role="rowgroup">
                        <div
                            v-for="row in rankings"
                            :key="row.id"
                            class="ranking-grid ranking-row"
                            :class="{ ['rank-' + row.rank]: row.rank <= medals.length }"
                            role="row"
                        >
                            <span class="ranking-position" role="cell">
                                <img v-if="medals[row.rank - 1]" :src="medals[row.rank - 1]" :alt="String(row.rank)" />
                                <span v-else>{{ String(row.rank).padStart(2, '0') }}</span>
                            </span>
                            <span class="ranking-community" role="cell">
                                <img :src="row.logo || defaultCommunityCover" alt="" />
                                <span class="text-line-1">{{ row.name }}</span>
                            </span>
                            <span class="ranking-members" role="cell">{{ row.member_count }}</span>
                            <span class="ranking-performance" role="cell">{{ row.kpi == null ? '--' : row.kpi }}</span>
                        </div>
                    </div>
                </section>
                <no-data v-if="hasLoaded && !rankings.length" />
            </main>
        </mescroll-vue>

        <section v-if="currentCommunity" class="ranking-grid ranking-row current-community" :aria-label="$t('我的社区')">
            <span class="ranking-position">{{ currentRankLabel }}</span>
            <span class="ranking-community">
                <img v-if="currentCommunity.logo" :src="currentCommunity.logo" alt="" />
                <span v-else class="current-community-avatar" aria-hidden="true">
                    <van-icon name="friends-o" />
                </span>
                <span class="text-line-1">{{ currentCommunity.name }}</span>
            </span>
            <span class="ranking-members">{{ currentCommunity.member_count }}</span>
            <span class="ranking-performance">{{ currentCommunity.kpi == null ? '--' : currentCommunity.kpi }}</span>
        </section>
    </div>
</template>

<script>
import firstMedal from '@img/community/rank-first.png'
import secondMedal from '@img/community/rank-second.png'
import thirdMedal from '@img/community/rank-third.png'
import defaultCommunityCover from '@img/community/cover-creators.png'

// 与接口文档中的 Community::RANK_LIMIT 一致。
const rankLimit = 20

export default {
    name: 'CommunityRanking',
    data() {
        return {
            mescroll: null,
            rankingRequest: null,
            hasLoaded: false,
            rankings: [],
            currentCommunity: null,
            defaultCommunityCover,
            medals: [firstMedal, secondMedal, thirdMedal],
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
        }
    },
    computed: {
        currentRankLabel() {
            const rank = this.currentCommunity?.rank
            if (rank > rankLimit) return `${rankLimit}+`
            return rank || '--'
        },
    },
    beforeDestroy() {
        this.rankingRequest?.abort()
        if (this.mescroll) {
            this.mescroll.destroy()
            this.mescroll = null
        }
    },
    methods: {
        mescrollInit(mescroll) {
            this.mescroll = mescroll
        },
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            const pageNo = page.num
            this.rankingRequest?.abort()
            const request = new AbortController()
            this.rankingRequest = request
            try {
                const params = { page_no: pageNo, page_size: page.size }
                const res = await this.$http.get('/api/community/rank', params, { signal: request.signal })
                if (request.signal.aborted || this.mescroll !== mescroll) return
                if (res.code !== 200 || !Array.isArray(res.data?.list)) {
                    throw new Error('社区业绩排行响应格式不匹配')
                }

                const { list, mine } = res.data
                if (pageNo === 1) {
                    this.rankings = list
                    this.currentCommunity = mine ?? null
                } else {
                    this.rankings = this.rankings.concat(list)
                }
                this.hasLoaded = true
                await this.$nextTick()
                if (!request.signal.aborted && this.mescroll === mescroll) {
                    mescroll.endBySize(list.length, rankLimit)
                }
            } catch (error) {
                if (request.signal.aborted || this.mescroll !== mescroll) return
                console.log('社区业绩排行榜加载失败', error)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.rankingRequest === request) this.rankingRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.community-rankings {
    --rankings-footer-space: env(safe-area-inset-bottom, 0px);

    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C url('~@img/community/ranking-background.png') center -30px / 750px 800px no-repeat;
    color: var(--app-text);

    &.has-current-community {
        --rankings-footer-space: calc(166px + env(safe-area-inset-bottom, 0px));
    }

    /deep/ .van-nav-bar {
        width: 750px;
        max-width: 100%;
        left: 50%;
        transform: translateX(-50%);
        background: transparent !important;
        backdrop-filter: none !important;

        .van-nav-bar__content {
            height: 108px;
        }

        .van-nav-bar__title {
            max-width: 70%;
            font-size: 32px;
            font-weight: 600;
            line-height: 45px;
        }

        .van-nav-bar__left {
            left: 30px;
            padding: 0;
        }
    }

    .rankings-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .rankings-scroll {
        position: fixed;
        top: 98px;
        bottom: 0;
        left: 50%;
        width: 750px;
        max-width: 100%;
        height: auto;
        padding-bottom: var(--rankings-footer-space);
        transform: translateX(-50%);
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .rankings-content {
        // 首屏列表不足一屏时仍保留可滚动距离，让 Mescroll 能触发上拉加载。
        min-height: calc(var(--app-viewport-height, 100vh) - 98px - var(--rankings-footer-space) + 4px);
        padding: 2px 30px 0;
    }

    .rankings-hero {
        display: block;
        width: 100%;
        height: auto;
    }

    .rankings-table {
        position: relative;
        margin-top: -47px;
    }

    .ranking-grid {
        display: grid;
        grid-template-columns: 90px minmax(0, 250px) 120px minmax(0, 1fr);
        align-items: center;
        padding-right: 30px;
        border-radius: 20px;
        background-color: var(--app-surface);
        box-shadow: inset 0 0 0 1px var(--app-surface);
        font-size: 24px;
        line-height: 34px;

        .ranking-position {
            display: flex;
            align-items: center;
            justify-content: center;
            color: rgba(255, 255, 255, 0.4);

            img {
                width: 44px;
                height: 44px;
            }
        }

        .ranking-community {
            display: flex;
            align-items: center;
            gap: 10px;
            min-width: 0;
            padding-right: 12px;
            font-weight: 500;

            img {
                flex: 0 0 auto;
                width: 60px;
                height: 60px;
                border-radius: 16px;
                object-fit: cover;
            }
        }

        .ranking-members {
            color: var(--app-text-muted);
        }

        .ranking-performance {
            min-width: 0;
            text-align: right;
        }
    }

    .rankings-heading {
        min-height: 66px;
        color: rgba(255, 255, 255, 0.4);
        backdrop-filter: blur(10px);
    }

    .ranking-rows {
        display: grid;
        gap: 10px;
        margin-top: 10px;
    }

    .ranking-row {
        position: relative;
        overflow: hidden;
        min-height: 92px;
        backdrop-filter: blur(10px);

        .ranking-performance {
            color: var(--podium-color, var(--app-text));
            font-size: 26px;
            font-weight: 500;
            line-height: 36px;
            overflow-wrap: anywhere;
        }

        &.rank-1 {
            --podium-color: #F3D660;
            --podium-tint: rgba(255, 205, 0, 0.2);
        }

        &.rank-2 {
            --podium-color: #B7C8EA;
            --podium-tint: rgba(183, 200, 234, 0.12);
        }

        &.rank-3 {
            --podium-color: #DE9875;
            --podium-tint: rgba(222, 152, 117, 0.12);
        }

        &.rank-1, &.rank-2, &.rank-3 {
            background-image: linear-gradient(90deg, var(--podium-tint), transparent 50%);

            &::before {
                position: absolute;
                inset: 0 auto 0 0;
                width: 10px;
                background: var(--podium-color);
                content: '';
            }
        }
    }

    .current-community {
        position: fixed;
        z-index: 2;
        bottom: calc(50px + env(safe-area-inset-bottom, 0px));
        left: 50%;
        width: 690px;
        max-width: calc(100% - 60px);
        transform: translateX(-50%);
        background-color: var(--app-primary);

        .current-community-avatar {
            display: grid;
            flex: 0 0 60px;
            height: 60px;
            place-items: center;
            border-radius: 16px;
            background: var(--app-surface);
            font-size: 32px;
        }
    }
}
</style>
