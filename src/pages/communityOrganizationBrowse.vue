<template>
    <div class="organization-browse">
        <van-nav-bar
            :class="{ 'organization-community-header': isCommunityDetail }"
            :title="$t(isCommunityDetail ? '社区' : '名下社区')"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="organization-browse-back" src="@img/community/review-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <community-mine
            v-if="community"
            class="organization-community-body"
            :community-info="community"
            :refresh-community="loadPage"
            read-only
            @open-live-join="$emit('open-live-join', $event)"
        />
        <main v-else-if="hasLoaded" class="organization-community-list">
            <h1 v-if="councilMember">{{ councilMember.email || councilMember.address || '--' }}</h1>
            <community-organization-card
                v-for="item in communities"
                :key="item.id"
                :community="item"
                @open="$emit('open-community', $event)"
            />
            <no-data v-if="!communities.length" />
        </main>
        <div v-else class="organization-browse-status">
            <van-loading v-if="request" color="var(--app-primary)">{{ $t('加载中 ...') }}</van-loading>
            <button v-else type="button" class="common-btn df-aic-jucen" @click="loadPage">
                <van-icon name="replay" />
                <span>{{ $t('加载失败') }}</span>
            </button>
        </div>
    </div>
</template>

<script>
import CommunityMine from '@/pages/communityMine.vue'
import CommunityOrganizationCard from '@components/communityOrganizationCard.vue'

export default {
    name: 'CommunityOrganizationBrowse',
    components: { CommunityMine, CommunityOrganizationCard },
    props: {
        councilId: {
            type: String,
            default: '',
        },
        communityId: {
            type: String,
            default: '',
        },
        cachedCouncil: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            community: null,
            councilMember: null,
            hasLoaded: false,
            request: null,
        }
    },
    computed: {
        isCommunityDetail() {
            return Boolean(this.communityId)
        },
        communities() {
            const communities = this.councilMember?.communities
            return Array.isArray(communities) ? communities : []
        },
    },
    created() {
        if (!this.isCommunityDetail && String(this.cachedCouncil?.id) === this.councilId && Array.isArray(this.cachedCouncil.communities)) {
            this.councilMember = this.cachedCouncil
            this.hasLoaded = true
        } else {
            this.loadPage()
        }
    },
    beforeDestroy() {
        this.request?.abort()
    },
    methods: {
        async loadPage() {
            if (this.request) return false
            const request = new AbortController()
            this.request = request
            try {
                if (this.isCommunityDetail) {
                    const res = await this.$http.get(`/api/community/org/communities/${this.communityId}`, {}, { signal: request.signal })
                    if (request.signal.aborted) return false
                    const info = res.data
                    if (res.code !== 200 || !info || String(info.id) !== this.communityId) {
                        throw new Error('名下社区主页响应格式不匹配')
                    }
                    this.community = info
                } else {
                    const member = await this.findCouncilMember(request.signal)
                    if (request.signal.aborted) return false
                    this.councilMember = member
                }
                this.hasLoaded = true
                return true
            } catch (error) {
                if (!request.signal.aborted) console.log('名下社区加载失败', error?.status || error?.message)
                return false
            } finally {
                this.request = null
            }
        },
        async findCouncilMember(signal) {
            // 刷新或直接访问列表时，按组织 ID 从董事的理事分页中恢复所选记录。
            const pageSize = 20
            for (let pageNo = 1; !signal.aborted; pageNo += 1) {
                const params = { page_no: pageNo, page_size: pageSize }
                const res = await this.$http.get('/api/community/org/subordinates', params, { signal })
                if (signal.aborted) return null
                if (res.code !== 200 || !Array.isArray(res.data?.list)) {
                    throw new Error('理事成员列表响应格式不匹配')
                }
                const { list, total } = res.data
                const member = list.find(item => Number(item.kind) === 2 && String(item.id) === this.councilId)
                if (member) return member
                if (list.length < pageSize || (Number.isInteger(total) && pageNo * pageSize >= total)) return null
            }
            return null
        },
    },
}
</script>

<style scoped lang="less">
.organization-browse {
    --organization-browse-header: 88px;
    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C;

    /deep/ .van-nav-bar {
        left: 50%;
        width: 750px;
        max-width: 100%;
        transform: translateX(-50%);

        &.organization-community-header {
            background:
                linear-gradient(180deg, rgba(5, 7, 12, 0.94), rgba(5, 7, 12, 0)),
                url('~@img/community/hero-background.png') center -29px / 750px 880px no-repeat !important;
        }

        .van-nav-bar__content {
            height: var(--organization-browse-header);
        }

        .van-nav-bar__left {
            left: 30px;
            padding: 0;
        }
    }

    .organization-browse-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .organization-community-body,
    .organization-community-list {
        position: absolute;
        inset: var(--organization-browse-header) 0 0;
    }

    .organization-community-body {
        --community-header-height: var(--organization-browse-header);
    }

    .organization-community-list {
        overflow: auto;
        padding: 30px 30px calc(30px + env(safe-area-inset-bottom, 0px));
        overscroll-behavior: contain;

        h1 {
            margin: 0 0 24px;
            font-size: 32px;
            line-height: 45px;
            overflow-wrap: anywhere;
        }
    }

    .organization-browse-status {
        padding: calc(var(--organization-browse-header) + 60px) 30px 30px;
        text-align: center;

        .common-btn {
            gap: 12px;
        }
    }
}
</style>
