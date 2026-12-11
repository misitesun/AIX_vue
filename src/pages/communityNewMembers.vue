<template>
    <div class="new-members-page">
        <van-nav-bar
            :title="$t('新成员')"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="new-members-back" src="@img/community/new-members-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <mescroll-vue
            class="new-members-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescroll = $event"
        >
            <main class="new-members-content">
                <div v-if="members.length" class="new-members-list">
                    <article v-for="member in members" :key="member.id" class="new-member-card df-aic-jusb">
                        <div class="member-info">
                            <h2>{{ member.email || member.address || '--' }}</h2>
                            <p>{{ member.created_at || '--' }}</p>
                        </div>
                        <div class="member-actions">
                            <button
                                type="button"
                                class="member-reject"
                                :disabled="!!auditRequest"
                                @click="auditMember(member, 2)"
                            >
                                {{ $t('拒绝') }}
                            </button>
                            <button
                                type="button"
                                class="member-approve"
                                :disabled="!!auditRequest"
                                @click="auditMember(member, 1)"
                            >
                                {{ $t('同意') }}
                            </button>
                        </div>
                    </article>
                </div>
                <no-data v-else-if="hasLoaded" />
            </main>
        </mescroll-vue>
    </div>
</template>

<script>
export default {
    name: 'CommunityNewMembers',
    data() {
        return {
            mescroll: null,
            listRequest: null,
            auditRequest: null,
            members: [],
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
    beforeDestroy() {
        this.listRequest?.abort()
        this.auditRequest?.abort()
        if (this.mescroll) {
            this.mescroll.destroy()
            this.mescroll = null
        }
    },
    methods: {
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            const pageNo = page.num
            this.listRequest?.abort()
            const request = new AbortController()
            this.listRequest = request
            try {
                const params = { page_no: pageNo, page_size: page.size, status: 0 }
                const res = await this.$http.get('/api/community/apply_list', params, { signal: request.signal })
                if (request.signal.aborted || this.mescroll !== mescroll) return
                const applications = res.data?.requests
                if (res.code !== 200 || !Array.isArray(applications)) {
                    throw new Error('加入申请列表响应格式不匹配')
                }

                this.members = pageNo === 1 ? applications : this.members.concat(applications)
                this.hasLoaded = true
                await this.$nextTick()
                if (!request.signal.aborted && this.mescroll === mescroll) {
                    mescroll.endSuccess(applications.length)
                }
            } catch (error) {
                if (request.signal.aborted || this.mescroll !== mescroll) return
                console.log('社区新成员列表加载失败', error?.status || error?.message)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.listRequest === request) this.listRequest = null
            }
        },
        refreshPendingMembers() {
            if (!this.mescroll) return
            // 审核后待审核记录的分页位置会变化，从第一页重新取数。
            this.mescroll.setScrollTop(0)
            this.mescroll.resetUpScroll()
            this.$emit('refresh-community')
        },
        async auditMember(member, status) {
            if (this.auditRequest) return
            const request = new AbortController()
            this.auditRequest = request
            const approve = status === 1
            const action = this.$t(approve ? '同意' : '拒绝')
            try {
                const confirmed = await this.$dialog.confirm({
                    title: action,
                    message: this.$t(approve ? '确认同意 {account} 的加入申请？' : '确认拒绝 {account} 的加入申请？', {
                        account: member.email || member.address || '--',
                    }),
                    confirmButtonText: action,
                    cancelButtonText: this.$t('取消'),
                    allowHtml: false,
                }).then(() => true, () => false)
                if (!confirmed || request.signal.aborted) return

                const res = await this.$http.post('/api/community/audit', { apply_id: member.id, status }, {
                    signal: request.signal,
                })
                if (request.signal.aborted || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('加入申请审核响应格式不匹配')

                this.members = this.members.filter(item => item.id !== member.id)
                this.$messageTip.success(this.$t(approve ? '已通过' : '已拒绝'))
                this.refreshPendingMembers()
            } catch (error) {
                if (request.signal.aborted) return
                console.log('社区加入申请审核失败', error?.status || error?.message)
                if (!error?.status) {
                    this.$toast(this.$t('审核结果未确认，正在刷新列表'))
                    this.refreshPendingMembers()
                }
            } finally {
                if (this.auditRequest === request) this.auditRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.new-members-page {
    --new-members-header-height: 108px;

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
            height: var(--new-members-header-height);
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

    .new-members-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .new-members-scroll {
        position: fixed;
        top: var(--new-members-header-height);
        bottom: 0;
        left: 50%;
        width: 750px;
        max-width: 100%;
        height: auto;
        transform: translateX(-50%);
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }

        .new-members-content {
            min-height: calc(var(--app-viewport-height, 100vh) - var(--new-members-header-height));
            padding: 20px 30px calc(30px + env(safe-area-inset-bottom, 0px));
        }
    }

    .new-members-list {
        display: grid;
        gap: 20px;

        .new-member-card {
            min-height: 146px;
            gap: 20px;
            padding: 28px;
            border: 2px solid var(--app-surface);
            border-radius: 20px;
            background: var(--app-surface);

            .member-info {
                flex: 1;
                min-width: 0;
                overflow-wrap: anywhere;

                h2 {
                    margin: 0;
                    font-size: 28px;
                    font-weight: 500;
                    line-height: 39px;
                }

                p {
                    margin: 11px 0 0;
                    color: var(--app-text-muted);
                    font-size: 24px;
                    line-height: 36px;
                }
            }

            .member-actions {
                display: grid;
                flex: 0 0 228px;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;

                button {
                    min-height: 60px;
                    padding: 8px 12px;
                    border: 1px solid;
                    border-radius: 999px;
                    font-family: inherit;
                    font-size: 24px;
                    font-weight: 600;
                    line-height: 28px;
                    overflow-wrap: anywhere;
                    cursor: pointer;

                    &:disabled {
                        opacity: 0.6;
                        cursor: default;
                    }
                }

                .member-reject {
                    border-color: rgba(255, 45, 45, 0.4);
                    background: rgba(255, 45, 45, 0.1);
                    color: #FF2D2D;
                }

                .member-approve {
                    border-color: rgba(183, 255, 45, 0.4);
                    background: rgba(183, 255, 45, 0.1);
                    color: #B7FF2D;
                }
            }
        }
    }
}
</style>
