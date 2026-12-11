<template>
    <div class="asset-records-page" :class="{ 'is-assessment': isAssessment }">
        <!-- 公共模块：固定顶部返回导航 -->
        <van-nav-bar
            :title="$t(isAssessment ? '考核明细' : '资产记录')"
            :fixed="true"
            :placeholder="!isAssessment"
            :border="false"
            z-index="99"
            @click-left="goBack"
        >
            <template #left>
                <span class="asset-records-back df-aic-jucen">
                    <van-icon name="arrow-left" size="14" color="#fff" />
                </span>
            </template>
        </van-nav-bar>

        <!-- 页面主体：四类记录共用一个 Mescroll 分页容器 -->
        <mescroll-vue
            ref="mescroll"
            class="asset-records-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescrollInit"
        >
            <main class="asset-records-content">
                <!-- 模块一：资产流水、提现、划转、互转类型切换 -->
                <nav v-if="!isAssessment" class="asset-record-tabs" role="tablist">
                    <button
                        v-for="tab in recordTabs"
                        :key="tab.value"
                        type="button"
                        role="tab"
                        class="asset-record-tab"
                        :class="{ active: activeType === tab.value }"
                        :aria-selected="activeType === tab.value"
                        @click="changeType(tab.value)"
                    >
                        {{ $t(tab.label) }}
                    </button>
                </nav>

                <!-- 模块二：提现接口要求审核状态必传，因此提供独立状态筛选。 -->
                <div v-if="activeType === 'withdraw'" class="withdraw-status-tabs" role="tablist">
                    <button
                        v-for="status in withdrawStatuses"
                        :key="status.value"
                        type="button"
                        role="tab"
                        class="withdraw-status-tab"
                        :class="{ active: withdrawStatus === status.value }"
                        :aria-selected="withdrawStatus === status.value"
                        @click="changeWithdrawStatus(status.value)"
                    >
                        {{ $t(status.label) }}
                    </button>
                </div>

                <!-- 跨项目划转与会员互转均按接口 type=1/2 分页，避免不同方向字段混用。 -->
                <div
                    v-else-if="activeType === 'transfer' || activeType === 'memberTransfer'"
                    class="record-direction-tabs"
                    role="tablist"
                >
                    <button
                        v-for="direction in transferDirections"
                        :key="direction.value"
                        type="button"
                        role="tab"
                        class="record-direction-tab"
                        :class="{ active: activeTransferDirection === direction.value }"
                        :aria-selected="activeTransferDirection === direction.value"
                        @click="changeTransferDirection(direction.value)"
                    >
                        {{ $t(direction.label) }}
                    </button>
                </div>

                <!-- 模块三：记录卡片。字段标题保留在模板，接口数据仅存原始业务字段。 -->
                <section class="asset-record-list-section">
                    <div v-if="records.length" class="asset-record-list">
                        <article v-for="record in records" :key="`${activeType}-${record.id}`" class="asset-record-card">
                            <!-- 资产流水卡片 -->
                            <template v-if="activeType === 'asset'">
                                <header class="asset-record-heading df-aic-jusb">
                                    <div class="asset-record-title df-aic">
                                        <div>
                                            <h2>{{ record.content }}</h2>
                                            <time>{{ record.createdAt }}</time>
                                        </div>
                                    </div>
                                    <div
                                        class="asset-record-amount"
                                        :class="record.isIncrease ? 'is-income' : 'is-expense'"
                                    >
                                        <template v-if="isAssessment">{{ record.amount }} {{ $t('分') }}</template>
                                        <template v-else>{{ record.isIncrease ? '+' : '−' }}{{ record.amount }} {{ record.symbol }}</template>
                                    </div>
                                </header>
                            </template>

                            <!-- 提现记录卡片 -->
                            <template v-else-if="activeType === 'withdraw'">
                                <header class="asset-record-heading df-aic-jusb">
                                    <div class="asset-record-title">
                                        <h2>{{ $t('提现记录') }}</h2>
                                        <time>{{ record.createdAt }}</time>
                                    </div>
                                    <span class="asset-record-status" :class="statusClass(record.status)">
                                        {{ $t(withdrawStatusLabel(record.status)) }}
                                    </span>
                                </header>
                                <div class="asset-record-primary-value">−{{ record.amount }} {{ record.symbol }}</div>
                                <div class="asset-record-details">
                                    <div class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('手续费') }}</span>
                                        <span>{{ record.fee }} {{ record.symbol }}</span>
                                    </div>
                                    <div class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('到账地址') }}</span>
                                        <span class="asset-record-long-value">{{ record.address }}</span>
                                    </div>
                                </div>
                            </template>

                            <!-- 划转记录卡片 -->
                            <template v-else-if="activeType === 'transfer'">
                                <header class="asset-record-heading df-aic-jusb">
                                    <div class="asset-record-title">
                                        <h2>{{ $t(record.isOutgoing ? '转出记录' : '转入记录') }}</h2>
                                        <time>{{ record.createdAt }}</time>
                                    </div>
                                    <span
                                        v-if="record.isOutgoing"
                                        class="asset-record-status"
                                        :class="statusClass(record.status)"
                                    >
                                        {{ $t(transferStatusLabel(record.status)) }}
                                    </span>
                                </header>
                                <div
                                    class="asset-record-primary-value"
                                    :class="record.isOutgoing ? 'is-expense' : 'is-income'"
                                >
                                    {{ record.isOutgoing ? '−' : '+' }}{{ record.amount }} {{ record.symbol }}
                                </div>
                                <div class="asset-record-details">
                                    <div v-if="record.isOutgoing" class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('手续费') }}</span>
                                        <span>{{ record.fee }} {{ record.symbol }}</span>
                                    </div>
                                    <div class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t(record.isOutgoing ? '接收账号' : '来源账号') }}</span>
                                        <span class="asset-record-long-value">{{ record.counterparty }}</span>
                                    </div>
                                    <div class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('转账单号') }}</span>
                                        <span class="asset-record-long-value">{{ record.transferNo }}</span>
                                    </div>
                                    <div
                                        v-if="record.isOutgoing && record.failReason"
                                        class="asset-record-detail asset-record-failure df-aic-jusb"
                                    >
                                        <span>{{ $t('失败原因') }}</span>
                                        <span class="asset-record-long-value">{{ record.failReason }}</span>
                                    </div>
                                </div>
                            </template>

                            <!-- 会员互转记录卡片：方向只以接口 type 字段判断。 -->
                            <template v-else>
                                <header class="asset-record-heading df-aic-jusb">
                                    <div class="asset-record-title">
                                        <h2>{{ $t(record.isOutgoing ? '转给' : '来自') }} {{ record.counterparty }}</h2>
                                        <time>{{ record.createdAt }}</time>
                                    </div>
                                </header>
                                <div
                                    class="asset-record-primary-value"
                                    :class="record.isOutgoing ? 'is-expense' : 'is-income'"
                                >
                                    {{ record.isOutgoing ? '−' : '+' }}{{ record.amount }} {{ record.symbol }}
                                </div>
                                <div class="asset-record-details">
                                    <div class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('对方账号') }}</span>
                                        <span class="asset-record-long-value">{{ record.counterparty }}</span>
                                    </div>
                                    <div v-if="record.isOutgoing" class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('手续费') }}</span>
                                        <span>{{ record.fee }} {{ record.symbol }}</span>
                                    </div>
                                    <div v-else class="asset-record-detail df-aic-jusb">
                                        <span>{{ $t('到账金额') }}</span>
                                        <span>{{ record.receivedAmount }} {{ record.symbol }}</span>
                                    </div>
                                </div>
                            </template>
                        </article>
                    </div>
                    <no-data v-else-if="!isAssessment || hasLoadedAssessment"></no-data>
                </section>
            </main>
        </mescroll-vue>
    </div>
</template>

<script>
import BigNumber from 'bignumber.js'

const RECORD_TYPES = ['asset', 'withdraw', 'transfer', 'memberTransfer']

export default {
    name: 'AssetRecords',
    props: {
        assessmentTargetType: {
            type: Number,
            default: null,
        },
    },
    data() {
        const isAssessment = this.assessmentTargetType !== null
        const queryType = isAssessment ? '' : String(this.$route.query.type || '')
        return {
            mescroll: null,
            assessmentRequest: null,
            hasLoadedAssessment: false,
            activeType: RECORD_TYPES.includes(queryType) ? queryType : 'asset',
            withdrawStatus: 1,
            crossTransferDirection: 1,
            memberTransferDirection: 1,
            recordTabs: [
                { value: 'asset', label: '资产流水' },
                { value: 'withdraw', label: '提现记录' },
                { value: 'transfer', label: '划转记录' },
                { value: 'memberTransfer', label: '互转记录' },
            ],
            withdrawStatuses: [
                { value: 1, label: '待审核' },
                { value: 2, label: '已通过' },
                { value: 3, label: '已拒绝' },
            ],
            transferDirections: [
                { value: 1, label: '转出' },
                { value: 2, label: '转入' },
            ],
            mescrollDown: isAssessment ? {
                textInOffset: this.$t('下拉刷新'),
                textOutOffset: this.$t('释放更新'),
                textLoading: this.$t('加载中 ...'),
            } : undefined,
            mescrollUp: {
                callback: this.upCallback,
                page: {
                    num: 0,
                    size: 20,
                },
                noMoreSize: 5,
                htmlNodata: isAssessment ? `<p class="upwarp-nodata">${this.$t('没有更多了')}</p>` : '',
                empty: {
                    use: false,
                },
            },
            records: [],
        }
    },
    watch: {
        '$route.query.type'(value) {
            if (this.isAssessment) return
            const nextType = RECORD_TYPES.includes(String(value)) ? String(value) : 'asset'
            if (nextType === this.activeType) return
            this.activeType = nextType
            this.resetRecords()
        },
    },
    computed: {
        isAssessment() {
            return this.assessmentTargetType !== null
        },
        activeTransferDirection() {
            return this.activeType === 'transfer'
                ? this.crossTransferDirection
                : this.memberTransferDirection
        },
    },
    beforeDestroy() {
        this.assessmentRequest?.abort()
        if (!this.mescroll) return
        this.mescroll.destroy()
        this.mescroll = null
    },
    methods: {
        goBack() {
            if (this.isAssessment) {
                this.$emit('back')
                return
            }
            this.$go(1, 1)
        },
        mescrollInit(mescroll) {
            this.mescroll = mescroll
        },
        changeType(type) {
            if (type === this.activeType) return
            this.activeType = type
            this.$router.replace({
                query: {
                    ...this.$route.query,
                    type,
                },
            }).catch(() => {})
            this.resetRecords()
        },
        changeWithdrawStatus(status) {
            if (status === this.withdrawStatus) return
            this.withdrawStatus = status
            this.resetRecords()
        },
        changeTransferDirection(direction) {
            const directionKey = this.activeType === 'transfer'
                ? 'crossTransferDirection'
                : 'memberTransferDirection'
            if (this[directionKey] === direction) return
            this[directionKey] = direction
            this.resetRecords()
        },
        resetRecords() {
            this.records = []
            this.mescroll && this.mescroll.resetUpScroll()
        },
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            const request = this.isAssessment ? new AbortController() : null
            if (request) {
                this.assessmentRequest?.abort()
                this.assessmentRequest = request
            }
            try {
                const pageParams = {
                    page_no: page.num,
                    page_size: Math.min(page.size || 20, 20),
                }
                let source = []

                if (request) {
                    const res = await this.$http.get('/api/community/score_logs', {
                        ...pageParams,
                        target_type: this.assessmentTargetType,
                    }, { signal: request.signal })
                    if (request.signal.aborted || this.mescroll !== mescroll) return
                    if (res.code !== 200 || !Array.isArray(res.data?.list)) {
                        throw new Error('考核明细响应格式不匹配')
                    }
                    source = res.data.list
                    this.hasLoadedAssessment = true
                } else if (this.activeType === 'withdraw') {
                    const res = await this.$http.get('/api/withdraws', {
                        ...pageParams,
                        apply_status: this.withdrawStatus,
                    })
                    source = res.code == 200 && res.data && Array.isArray(res.data.withdraws)
                        ? res.data.withdraws
                        : []
                } else if (this.activeType === 'transfer') {
                    const res = await this.$http.get('/api/cross_transfers', {
                        ...pageParams,
                        type: this.crossTransferDirection,
                    })
                    source = res.code == 200 && res.data && Array.isArray(res.data.cross_transfers)
                        ? res.data.cross_transfers
                        : []
                } else if (this.activeType === 'memberTransfer') {
                    const res = await this.$http.get('/api/transfers', {
                        ...pageParams,
                        type: this.memberTransferDirection,
                    })
                    source = res.code == 200 && res.data && Array.isArray(res.data.transfers)
                        ? res.data.transfers
                        : []
                } else {
                    // 充值暂无独立记录接口，资产流水不传 ccy，规避文档注明的历史校验限制。
                    const res = await this.$http.get('/api/asset_logs', pageParams)
                    source = res.code == 200 && res.data && Array.isArray(res.data.asset_logs)
                        ? res.data.asset_logs
                        : []
                }

                if (this.mescroll !== mescroll) return
                const currentPageRecords = source.map(item => this.mapRecord(item))
                this.records = pageParams.page_no === 1 ? currentPageRecords : this.records.concat(currentPageRecords)
                await this.$nextTick()
                if (this.mescroll !== mescroll || request?.signal.aborted) return
                mescroll.endSuccess(source.length)
            } catch (error) {
                if (this.mescroll !== mescroll || request?.signal.aborted) return
                console.log('记录加载失败', error)
                mescroll.endErr()
                if (request && !error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (request && this.assessmentRequest === request) this.assessmentRequest = null
            }
        },
        mapRecord(item) {
            if (this.isAssessment) {
                const isIncrease = item.direction === 1
                const amount = item.change_score
                return {
                    id: item.id,
                    content: item.remark || '--',
                    amount: amount == null ? '--' : `${isIncrease ? '+' : '−'}${amount}`,
                    isIncrease,
                    createdAt: item.created_at || '--',
                }
            }
            if (this.activeType === 'withdraw') {
                return {
                    id: item.id,
                    amount: item.amount,
                    fee: item.fee,
                    status: Number(item.apply_status),
                    createdAt: item.created_at,
                    symbol: this.currencySymbol(item.ccy),
                    address: item.address || this.$t('无数据'),
                }
            }
            if (this.activeType === 'transfer') {
                const isOutgoing = Number(item.type) === 1
                return {
                    id: item.id,
                    amount: item.amount,
                    fee: item.fee,
                    isOutgoing,
                    status: isOutgoing ? Number(item.status) : null,
                    createdAt: item.created_at,
                    symbol: this.currencySymbol(item.ccy),
                    counterparty: isOutgoing
                        ? item.to_account || this.$t('无数据')
                        : item.from_account || this.$t('无数据'),
                    transferNo: item.transfer_no || this.$t('无数据'),
                    failReason: isOutgoing ? item.fail_reason || '' : '',
                }
            }
            if (this.activeType === 'memberTransfer') {
                const fee = item.fee === undefined || item.fee === null || item.fee === '' ? '0' : item.fee
                const counterpartyEmail = String(item.email || '').trim()
                const counterpartyAddress = String(item.address || '').trim()
                return {
                    id: item.id,
                    amount: item.amount,
                    fee,
                    isOutgoing: Number(item.type) === 1,
                    createdAt: item.created_at,
                    symbol: this.currencySymbol(item.ccy),
                    counterparty: counterpartyEmail || counterpartyAddress || this.$t('无数据'),
                    receivedAmount: this.getReceivedAmount(item.amount, fee),
                }
            }
            return {
                id: item.id,
                isIncrease: Number(item.is_inc) === 1,
                amount: item.amount,
                symbol: this.currencySymbol(item.ccy),
                content: item.content || this.$t('无数据'),
                createdAt: item.created_at,
            }
        },
        currencySymbol(ccy) {
            const symbolMap = {
                balance_usdt: 'USDT',
                balance_aix: 'AIX',
                balance_axe: 'AXE',
                balance_year_usdt: this.$t('年终奖USDT'),
                balance_year_aix: this.$t('年终奖AIX'),
            }
            return symbolMap[ccy] || ccy || this.$t('无数据')
        },
        getReceivedAmount(amount, fee) {
            const amountValue = new BigNumber(amount)
            const feeValue = new BigNumber(fee)
            if (!amountValue.isFinite() || !feeValue.isFinite()) return this.$t('无数据')
            const receivedAmount = amountValue.minus(feeValue)
            return receivedAmount.isNegative() ? '0.000000' : receivedAmount.toFixed(6)
        },
        withdrawStatusLabel(status) {
            return {
                1: '待审核',
                2: '已通过',
                3: '已拒绝',
            }[status] || '无数据'
        },
        transferStatusLabel(status) {
            return {
                1: '处理中',
                2: '成功',
                3: '失败',
            }[status] || '无数据'
        },
        statusClass(status) {
            return {
                1: 'is-pending',
                2: 'is-success',
                3: 'is-failed',
            }[status] || ''
        },
    },
}
</script>

<style scoped lang="less">
.asset-records-page {
    width: 750px;
    min-height: 100vh;
    margin: 0 auto;
    background: #01050C;
    color: #FFFFFF;

    button {
        margin: 0;
        padding: 0;
        border: 0;
        outline: 0;
        appearance: none;
        -webkit-appearance: none;
        background: transparent;
        color: inherit;
        font: inherit;
    }

    .asset-records-back {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.10);
    }

    .asset-records-scroll {
        position: fixed;
        z-index: 1;
        top: 88px;
        bottom: 0;
        left: 50%;
        width: 750px;
        height: auto;
        transform: translateX(-50%);
        background: #01050C;

        .asset-records-content {
            width: 750px;
            min-height: 100%;
            padding: 24px 30px 50px;
        }

        // 模块一：顶部类型切换，沿用项目蓝色选中胶囊样式。
        .asset-record-tabs {
            position: sticky;
            top: 0;
            z-index: 5;
            display: grid;
            width: 690px;
            height: 76px;
            padding: 6px;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.10);
            backdrop-filter: blur(18px);
            -webkit-backdrop-filter: blur(18px);

            .asset-record-tab {
                min-width: 0;
                overflow: hidden;
                padding: 0 4px;
                border-radius: 999px;
                color: rgba(255, 255, 255, 0.60);
                font-size: 20px;
                font-weight: 500;
                text-overflow: ellipsis;
                white-space: nowrap;

                &.active {
                    background: #1261F3;
                    color: #FFFFFF;
                    font-weight: 600;
                    box-shadow: 0 8px 24px rgba(18, 97, 243, 0.28);
                }
            }
        }

        // 模块二：提现审核状态筛选。
        .withdraw-status-tabs {
            display: flex;
            width: 690px;
            margin-top: 24px;
            gap: 16px;
            overflow-x: auto;
            scrollbar-width: none;

            &::-webkit-scrollbar {
                display: none;
            }

            .withdraw-status-tab {
                min-width: 126px;
                height: 58px;
                padding: 0 24px;
                flex: none;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.10);
                color: rgba(255, 255, 255, 0.55);
                font-size: 22px;
                white-space: nowrap;

                &.active {
                    border: 1px solid rgba(76, 145, 255, 0.65);
                    background: rgba(18, 97, 243, 0.20);
                    color: #4C91FF;
                }
            }
        }

        // 模块二：跨项目划转与会员互转的转出／转入筛选。
        .record-direction-tabs {
            display: grid;
            width: 690px;
            height: 58px;
            margin-top: 24px;
            padding: 4px;
            box-sizing: border-box;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.10);

            .record-direction-tab {
                min-width: 0;
                border-radius: 999px;
                color: rgba(255, 255, 255, 0.55);
                font-size: 22px;
                white-space: nowrap;

                &.active {
                    background: rgba(18, 97, 243, 0.82);
                    color: #FFFFFF;
                    font-weight: 600;
                    box-shadow: 0 4px 16px rgba(18, 97, 243, 0.28);
                }
            }
        }

        // 模块三：四类记录共用的深色毛玻璃卡片。
        .asset-record-list-section {
            width: 690px;
            margin-top: 28px;

            .asset-record-list {
                display: flex;
                flex-direction: column;
                gap: 20px;

                .asset-record-card {
                    width: 690px;
                    padding: 30px;
                    border: 1px solid rgba(255, 255, 255, 0.06);
                    border-radius: 30px;
                    background: linear-gradient(145deg, rgba(34, 39, 48, 0.96), rgba(25, 29, 36, 0.96));
                    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);

                    .asset-record-heading {
                        width: 630px;
                        gap: 18px;

                        .asset-record-title {
                            min-width: 0;
                            gap: 16px;

                            h2 {
                                max-width: 350px;
                                margin: 0;
                                overflow: hidden;
                                font-size: 28px;
                                font-weight: 500;
                                line-height: 40px;
                                text-overflow: ellipsis;
                                white-space: nowrap;
                            }

                            time {
                                display: block;
                                margin-top: 6px;
                                color: rgba(255, 255, 255, 0.42);
                                font-size: 21px;
                                line-height: 30px;
                            }
                        }

                        .asset-record-amount {
                            flex: none;
                            font-family: "Poppins", "Avenir Next", "Helvetica Neue", sans-serif;
                            font-size: 25px;
                            font-weight: 600;
                            white-space: nowrap;

                            &.is-income {
                                color: #30E05B;
                            }

                            &.is-expense {
                                color: #FF4146;
                            }
                        }

                        .asset-record-status {
                            min-width: 108px;
                            height: 48px;
                            padding: 7px 20px;
                            flex: none;
                            border-radius: 999px;
                            font-size: 22px;
                            line-height: 34px;
                            text-align: center;
                            white-space: nowrap;

                            &.is-pending {
                                background: rgba(255, 166, 0, 0.14);
                                color: #FFA600;
                            }

                            &.is-success {
                                background: rgba(48, 224, 91, 0.14);
                                color: #30E05B;
                            }

                            &.is-failed {
                                background: rgba(255, 65, 70, 0.14);
                                color: #FF4146;
                            }
                        }
                    }

                    .asset-record-primary-value {
                        margin-top: 30px;
                        font-family: "Poppins", "Avenir Next", "Helvetica Neue", sans-serif;
                        font-size: 38px;
                        font-weight: 500;
                        line-height: 56px;

                        &.is-income {
                            color: #30E05B;
                        }

                        &.is-expense {
                            color: #FF4146;
                        }
                    }

                    .asset-record-details {
                        margin-top: 24px;
                        padding-top: 22px;
                        border-top: 1px solid rgba(255, 255, 255, 0.10);

                        .asset-record-detail {
                            min-height: 42px;
                            color: rgba(255, 255, 255, 0.90);
                            font-size: 23px;
                            line-height: 34px;

                            & + .asset-record-detail {
                                margin-top: 14px;
                            }

                            > span:first-child {
                                flex: none;
                                color: rgba(255, 255, 255, 0.45);
                            }

                            .asset-record-long-value {
                                max-width: 450px;
                                margin-left: 24px;
                                overflow: hidden;
                                text-align: right;
                                text-overflow: ellipsis;
                                white-space: nowrap;
                            }

                            &.asset-record-failure {
                                color: #FF676B;
                            }
                        }
                    }

                }
            }
        }
    }

    &.is-assessment .asset-records-scroll {
        .asset-record-list-section {
            margin-top: 0;

            .asset-record-heading {
                width: 100%;

                .asset-record-title h2 {
                    max-width: none;
                    overflow-wrap: anywhere;
                    white-space: normal;
                }
            }
        }
    }
}
</style>
