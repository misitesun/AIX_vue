<template>
    <div class="board-home" :class="{ 'is-director': isDirector }">
        <van-nav-bar
            :title="$t(roleLabel)"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="board-back" src="@img/community/review-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <mescroll-vue
            class="board-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescroll = $event"
        >
            <main class="board-content">
                <header class="board-identity">
                    <h1>{{ $t('身份-{role}', { role: $t(roleLabel) }) }}</h1>
                    <p>{{ profile.email || profile.address || '--' }}</p>
                    <img :src="crown" alt="" />
                </header>

                <section class="board-salary">
                    <h2>{{ $t(isDirector ? '董事月薪' : '理事月薪') }}</h2>
                    <p class="salary-amount">{{ displayValue(profile.subsidy_amount, 'USDT') }}</p>
                    <div class="salary-reward df-aic-jusb">
                        <span>{{ $t('超额奖励') }}</span>
                        <strong>{{ displayValue(profile.excess_amount, 'USDT') }}</strong>
                    </div>
                    <button type="button" class="live-entry df-aic-jucen" @click="$emit('apply-live')">
                        <img src="@img/community/board-home-video.svg" alt="" />
                        <span>{{ $t('申请直播') }}</span>
                    </button>
                </section>

                <community-broadcasts
                    class="board-broadcasts"
                    :trainings="trainings"
                    :levels="broadcastLevels"
                    @open-live-join="$emit('open-live-join', $event)"
                />

                <section class="board-score">
                    <h2>{{ $t('本月考核分数') }}</h2>
                    <div class="score-summary df-aic">
                        <p><strong>{{ displayValue(profile.score) }}</strong><span v-if="profile.score != null && profile.score !== ''">{{ $t('分') }}</span></p>
                        <button
                            type="button"
                            class="score-entry df-aic-jucen"
                            :disabled="!matchesRole(organization)"
                            @click="$emit('open-assessment')"
                        >
                            <span>{{ $t('考核明细') }}</span>
                            <img src="@img/community/board-home-score-arrow.svg" alt="" />
                        </button>
                    </div>
                    <img class="score-medal" src="@img/community/board-home-score-medal.png" alt="" />
                </section>

                <section class="board-records">
                    <h2>{{ $t(isDirector ? '理事成员' : '名下社区') }}({{ displayValue(total) }})</h2>
                    <template v-if="isDirector">
                        <article v-for="member in records" :key="member.id" class="board-record member-record">
                            <header class="record-heading">
                                <h3>{{ member.email || member.address || '--' }}</h3>
                                <p>{{ displayValue(member.created_at) }}</p>
                            </header>
                            <dl class="record-metadata">
                                <div><dt>{{ $t('名下社区') }}</dt><dd>{{ displayValue(member.community_count, $t('个')) }}</dd></div>
                                <div><dt>{{ $t('已完成任务') }}</dt><dd class="completed-count">{{ displayValue(member.finished_community_count, $t('个')) }}</dd></div>
                            </dl>
                            <button
                                type="button"
                                class="record-open"
                                :aria-label="member.email || member.address || $t('名下社区')"
                                :disabled="!member.id"
                                @click="$emit('open-council', member)"
                            >
                                <img class="record-arrow" src="@img/community/board-home-card-arrow.svg" alt="" />
                            </button>
                        </article>
                    </template>
                    <template v-else>
                        <community-organization-card
                            v-for="community in records"
                            :key="community.id"
                            :community="community"
                            @open="$emit('open-community', $event)"
                        />
                    </template>
                </section>
                <no-data v-if="hasLoaded && !records.length" />
            </main>
        </mescroll-vue>
    </div>
</template>

<script>
import CommunityBroadcasts from '@components/communityBroadcasts.vue'
import CommunityOrganizationCard from '@components/communityOrganizationCard.vue'
import directorCrown from '@img/community/director-home-crown.png'
import councilCrown from '@img/community/council-home-crown.png'

export default {
    name: 'CommunityBoard',
    components: { CommunityBroadcasts, CommunityOrganizationCard },
    props: {
        role: {
            type: String,
            required: true,
        },
        organization: {
            type: Object,
            default: null,
        },
        refreshOrganization: {
            type: Function,
            required: true,
        },
    },
    data() {
        return {
            mescroll: null,
            listRequest: null,
            records: [],
            total: null,
            hasLoaded: false,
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
        isDirector() {
            return this.role === 'director'
        },
        broadcastLevels() {
            // 4 为平台直播，3 为董事直播。
            return this.isDirector ? [4] : [4, 3]
        },
        roleLabel() {
            return this.isDirector ? '董事' : '理事'
        },
        crown() {
            return this.isDirector ? directorCrown : councilCrown
        },
        profile() {
            return this.matchesRole(this.organization) ? this.organization : {}
        },
        trainings() {
            return Array.isArray(this.profile.trainings) ? this.profile.trainings : []
        },
    },
    beforeDestroy() {
        this.listRequest?.abort()
        if (this.mescroll) {
            this.mescroll.destroy()
            this.mescroll = null
        }
    },
    methods: {
        matchesRole(organization) {
            if (!organization) return false
            const { role } = organization
            return role == null || role === '' || Number(role) === (this.isDirector ? 1 : 2)
        },
        displayValue(value, unit) {
            if (value == null || value === '') return '--'
            return unit ? `${value} ${unit}` : value
        },
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            const pageNo = page.num
            this.listRequest?.abort()
            const request = new AbortController()
            this.listRequest = request
            const isCurrentRequest = () => !request.signal.aborted && this.mescroll === mescroll

            try {
                const organization = pageNo === 1 ? await this.refreshOrganization() : this.organization
                if (!isCurrentRequest()) return
                if (organization === undefined) {
                    mescroll.endErr()
                    return
                }
                if (!this.matchesRole(organization)) {
                    this.records = []
                    this.total = null
                    this.hasLoaded = true
                    mescroll.endSuccess(0)
                    return
                }

                const params = { page_no: pageNo, page_size: page.size }
                const res = await this.$http.get('/api/community/org/subordinates', params, { signal: request.signal })
                if (!isCurrentRequest()) return
                if (res.code !== 200 || !Array.isArray(res.data?.list)) {
                    throw new Error('组织下属列表响应格式不匹配')
                }

                const { list, total } = res.data
                this.records = pageNo === 1 ? list : this.records.concat(list)
                this.total = total
                this.hasLoaded = true
                await this.$nextTick()
                if (!isCurrentRequest()) return

                if (Number.isInteger(total) && total >= 0) mescroll.endBySize(list.length, total)
                else mescroll.endSuccess(list.length)
            } catch (error) {
                if (!isCurrentRequest()) return
                console.log('组织下属列表加载失败', error?.status || error?.message)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.listRequest === request) this.listRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.board-home {
    --board-heading-color: #83AEFF;
    --board-score-color: #FF9D00;

    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C url('~@img/community/council-home-background.png') center -29px / 750px 880px no-repeat;
    color: var(--app-text);

    &.is-director {
        --board-heading-color: #9E83FF;
        --board-score-color: #FF2D2D;

        background-image: url('~@img/community/director-home-background.png');

        .board-content .board-score {
            background-image: url('~@img/community/director-home-score-glow.svg');
        }
    }

    /deep/ .van-nav-bar__content {
        height: 108px;
    }

    /deep/ .van-nav-bar {
        left: 50%;
        width: 750px;
        max-width: 100%;
        transform: translateX(-50%);
        background: transparent !important;
        backdrop-filter: none !important;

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

    .board-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .board-scroll {
        position: absolute;
        inset: 108px 0 0;
        height: auto;
        overscroll-behavior: contain;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .board-content {
        padding: 0 30px calc(30px + env(safe-area-inset-bottom, 0px));

        h1, h2, h3, p, dl, dd {
            margin: 0;
        }

        button {
            border: 0;
            border-radius: 999px;
            background: var(--app-primary);
            color: var(--app-text);
            font-family: inherit;
            font-weight: 600;
            opacity: 1;
        }

        .board-identity {
            position: relative;
            padding: 43px 250px 30px 0;

            h1 {
                background: linear-gradient(180deg, #fff 36%, var(--board-heading-color) 100%);
                background-clip: text;
                -webkit-background-clip: text;
                color: transparent;
                font-size: 52px;
                font-weight: 700;
                line-height: 63px;
                overflow-wrap: anywhere;
            }

            p {
                margin-top: 10px;
                font-size: 28px;
                font-weight: 500;
                line-height: 39px;
                overflow-wrap: anywhere;
            }

            img {
                position: absolute;
                z-index: 2;
                top: -17px;
                right: 10px;
                width: 248px;
                height: 248px;
                pointer-events: none;
            }
        }

        .board-salary {
            padding: 30px;
            border-radius: 40px;
            background: var(--app-surface);
            box-shadow: inset 0 0 0 2px var(--app-surface);
            backdrop-filter: blur(10px);

            h2 {
                font-size: 28px;
                font-weight: 400;
                line-height: 39px;
            }

            .salary-amount {
                margin-top: 16px;
                font-size: 48px;
                font-weight: 600;
                line-height: 72px;
            }

            .salary-reward {
                gap: 12px;
                margin-top: 20px;
                padding-top: 24px;
                border-top: 1px solid var(--app-surface);
                font-size: 28px;
                line-height: 39px;

                strong {
                    color: #B7FF2D;
                    font-weight: 500;
                    white-space: nowrap;
                }
            }

            .live-entry {
                width: 100%;
                min-height: 80px;
                gap: 10px;
                margin-top: 30px;
                font-size: 28px;
                line-height: 39px;

                img {
                    width: 32px;
                    height: 32px;
                }
            }
        }

        .board-broadcasts {
            margin-top: 20px;
        }

        .board-score {
            position: relative;
            margin-top: 20px;
            padding: 30px;
            border-radius: 32px;
            background: var(--app-surface) url('~@img/community/board-home-score-glow.svg') right center / 463px 226px no-repeat;
            backdrop-filter: blur(10px);

            h2 {
                padding-right: 170px;
                font-size: 32px;
                font-weight: 500;
                line-height: 39px;
            }

            .score-summary {
                min-height: 107px;
                gap: 20px;
                margin-top: 20px;
                padding-right: 170px;

                p {
                    display: flex;
                    align-items: baseline;
                    min-width: 148px;
                    font-size: 32px;
                    font-weight: 600;
                    line-height: 1;
                    white-space: nowrap;

                    strong {
                        color: var(--board-score-color);
                        font-size: 88px;
                        line-height: 107px;
                    }
                }

                .score-entry {
                    gap: 10px;
                    min-height: 56px;
                    padding: 8px 20px;
                    transform: translateY(8px);
                    font-size: 24px;
                    line-height: 34px;

                    img {
                        flex: 0 0 auto;
                        width: 20px;
                        height: 20px;
                    }
                }
            }

            .score-medal {
                position: absolute;
                top: 30px;
                right: 30px;
                width: 160px;
                height: 160px;
                pointer-events: none;
            }
        }

        .board-records {
            margin-top: 30px;

            h2 {
                margin-bottom: 24px;
                font-size: 32px;
                font-weight: 400;
                line-height: 45px;
            }

            .member-record {
                position: relative;
                margin-bottom: 20px;
                padding: 30px;
                border-radius: 32px;
                background: var(--app-surface);

                &:last-child {
                    margin-bottom: 0;
                }

                .record-heading {
                    position: relative;
                    padding-right: 66px;

                    h3 {
                        font-size: 28px;
                        font-weight: 600;
                        line-height: 42px;
                        overflow-wrap: anywhere;
                    }

                    p {
                        margin-top: 12px;
                        color: var(--app-text-muted);
                        font-size: 24px;
                        line-height: 34px;
                        overflow-wrap: anywhere;
                    }
                }

                .record-open {
                    position: absolute;
                    inset: 0;
                    padding: 0;
                    border-radius: inherit;
                    background: transparent;
                    cursor: pointer;

                    &:disabled {
                        cursor: default;
                    }

                    &:focus-visible {
                        outline: 2px solid var(--app-primary-light);
                    }

                    .record-arrow {
                        position: absolute;
                        top: 30px;
                        right: 30px;
                        width: 52px;
                        height: 52px;
                    }
                }

                .record-metadata {
                    display: grid;
                    gap: 20px;
                    margin-top: 28px;
                    padding-top: 28px;
                    border-top: 1px solid var(--app-surface);
                    font-size: 24px;
                    line-height: 36px;

                    div {
                        display: flex;
                        justify-content: space-between;
                        gap: 12px;
                    }

                    dt, dd span, .record-date {
                        color: var(--app-text-muted);
                    }

                    dd {
                        min-width: 0;
                        overflow-wrap: anywhere;
                        text-align: right;

                        &.completed-count {
                            color: #B7FF2D;
                        }
                    }
                }
            }
        }
    }
}
</style>
