<template>
    <a
        v-if="url"
        class="ai-customer-service"
        :href="url"
        :aria-label="$t('AI智能客服')"
        :title="$t('AI智能客服')"
        target="_blank"
        rel="noopener noreferrer"
        @click="openInApp"
    >
        <img src="@img/ai-customer-service.svg" alt="" />
    </a>
</template>

<script>
// 五个主页共用公开配置，切换 Tab 时复用同一次请求。请求失败后允许下次进入重试。
let serviceUrlRequest = null

function getServiceUrl(http) {
    if (!serviceUrlRequest) {
        serviceUrlRequest = http.get('/api/config/config', {}, {
            skipAuth: true,
            skipUnauthorizedRedirect: true,
        }).then(({ code, data }) => {
            const value = data && data.ai_customer_service_url
            if (code !== 200 || typeof value !== 'string' || !value.trim()) return ''
            const url = new URL(value.trim())
            return ['https:', 'http:'].includes(url.protocol) ? url.href : ''
        }).catch(error => {
            serviceUrlRequest = null
            console.log('AI 客服链接加载失败', error.status || error.name)
            return ''
        })
    }
    return serviceUrlRequest
}

export default {
    name: 'AiCustomerService',
    data() {
        return { url: '' }
    },
    async created() {
        this.url = await getServiceUrl(this.$http)
    },
    methods: {
        openInApp(event) {
            if (!window.__FROM_FLUTTER__ || typeof window.sendMessageToFlutter !== 'function') return
            // 现有 App 使用该消息在系统浏览器打开 HTTP(S) 链接。
            window.sendMessageToFlutter(JSON.stringify({ type: 'openTransactionRecord', url: this.url }))
            event.preventDefault()
        },
    },
}
</script>

<style scoped lang="less">
// 随公共顶栏悬浮，独立占位，避免盖住下方的社区管理和资产操作。
.ai-customer-service {
    display: block;
    flex: 0 0 80px;
    width: 80px;
    height: 80px;
    margin-left: 4px;
    margin-right: -8px;
    border-radius: 50%;
    box-shadow: 0 6px 20px rgba(0, 63, 206, 0.42);
    touch-action: manipulation;

    img {
        display: block;
        width: 100%;
        height: 100%;
    }

    &:active {
        transform: scale(0.94);
    }

    &:focus-visible {
        outline: 3px solid #85EDFF;
        outline-offset: 4px;
    }
}
</style>
