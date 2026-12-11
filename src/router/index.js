import Vue from 'vue'
import Router from 'vue-router'
Vue.use(Router)
const router = new Router({
    mode: 'history',
    base: '/aix/',
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) {
            return savedPosition
        } else {
            return {
                x: 0,
                y: 0
            }
        }
    },
    routes: [
        // 启动页：根据登录态和钱包环境分流至对应登录页。
        {
            path: '/',
            name: 'startup',
            component: () =>
                import("@/pages/startup"),
            meta: { public: true },
        },
        // 邮箱登录
        {
            path: '/email-login',
            name: 'login',
            component: () =>
                import("@/pages/emailLogin"),
            meta: { public: true, guestOnly: true },
        },
        // 钱包地址签名登录
        {
            path: '/wallet-login',
            name: 'walletLogin',
            component: () =>
                import("@/pages/login"),
            meta: { public: true, guestOnly: true },
        },
        // 邮箱注册
        {
            path: '/register',
            name: 'register',
            component: () =>
                import("@/pages/register"),
            meta: { public: true, guestOnly: true },
        },
        // APP 下载页：无需登录即可访问。
        {
            path: '/download',
            name: 'appDownload',
            component: () =>
                import("@/pages/download"),
            meta: { public: true },
        },
        // 忘记登录密码
        {
            path: '/forgot-password',
            name: 'forgotPassword',
            component: () =>
                import("@/pages/forgotPassword"),
            meta: { public: true, guestOnly: true },
        },
        // 设置 - 修改登录密码
        {
            path: '/settings/login-password',
            name: 'changeLoginPassword',
            component: () =>
                import("@/pages/changeLoginPassword"),
        },
        // 设置 - 修改支付密码
        {
            path: '/settings/pay-password',
            name: 'changePayPassword',
            component: () =>
                import("@/pages/changePayPassword"),
        },
        // 设置 - 绑定邮箱
        {
            path: '/settings/bind-email',
            name: 'bindEmail',
            component: () =>
                import("@/pages/accountBinding"),
            props: { bindingType: 'email' },
        },
        // 设置 - 绑定钱包地址
        {
            path: '/settings/bind-wallet-address',
            name: 'bindWalletAddress',
            component: () =>
                import("@/pages/accountBinding"),
            props: { bindingType: 'address' },
        },
        // 设置 - 切换已保存的邮箱账号
        {
            path: '/settings/accounts',
            name: 'switchAccount',
            component: () =>
                import("@/pages/switchAccount"),
        },

        // 首页
        {
            path: '/index',
            name: 'index',
            component: () =>
                import("@/pages/index"),
        },
        // 独立签到视频：完成接口要求的观看时长后才允许关闭。
        {
            path: '/checkin-video',
            name: 'checkinVideo',
            component: () =>
                import("@/pages/checkinVideo"),
        },
        // 首页全网实时交易记录
        {
            path: '/transactions',
            name: 'globalTransactions',
            component: () =>
                import("@/pages/globalTransactions"),
        },
        // 全网实时交易详情
        {
            path: '/transactions/:transactionId',
            name: 'transactionDetail',
            component: () =>
                import("@/pages/transactionDetail"),
        },
        // 节点
        {
            path: '/node',
            name: 'node',
            component: () =>
                import("@/pages/node"),
        },
        // 节点认购订单记录
        {
            path: '/node/orders',
            name: 'nodeOrders',
            component: () =>
                import("@/pages/nodeOrders"),
        },
        // 社区
        {
            path: '/community',
            name: 'community',
            component: () =>
                import("@/pages/community"),
            children: [
                {
                    path: 'discovery',
                    name: 'communityDiscovery',
                    components: {},
                },
                {
                    path: 'my-community',
                    name: 'communityMine',
                    component: () =>
                        import("@/pages/communityMine"),
                },
                {
                    path: 'my-community/assessment',
                    name: 'communityAssessment',
                    component: () =>
                        import("@/pages/assetRecords"),
                    props: { assessmentTargetType: 1 },
                    meta: { assessmentReturnRoute: 'communityMine' },
                },
                {
                    path: 'my-community/new-members',
                    name: 'communityNewMembers',
                    component: () =>
                        import("@/pages/communityNewMembers"),
                },
                {
                    path: 'my-community/live-application/:role(ceo|dean)',
                    name: 'communityMineLive',
                    component: () =>
                        import("@/pages/communityLiveApplication"),
                    props: true,
                    children: [
                        {
                            path: 'records',
                            name: 'communityMineLiveRecords',
                            component: () =>
                                import("@/pages/communityLiveRecords"),
                        },
                    ],
                },
                {
                    path: 'ranking',
                    name: 'communityRanking',
                    component: () =>
                        import("@/pages/communityRanking"),
                },
                {
                    path: 'review',
                    name: 'communityReview',
                    component: () =>
                        import("@/pages/communityReview"),
                },
                {
                    path: 'director',
                    name: 'communityDirector',
                    component: () =>
                        import("@/pages/communityBoard"),
                    props: { role: 'director' },
                },
                {
                    path: 'director/assessment',
                    name: 'communityDirectorAssessment',
                    component: () =>
                        import("@/pages/assetRecords"),
                    props: { assessmentTargetType: 3 },
                    meta: { assessmentReturnRoute: 'communityDirector' },
                },
                {
                    path: 'director/councils/:councilId(\\d+)/communities',
                    name: 'communityDirectorCouncilCommunities',
                    component: () =>
                        import("@/pages/communityOrganizationBrowse"),
                    props: true,
                    meta: { organizationBrowseReturnRoute: 'communityDirector' },
                },
                {
                    path: 'director/councils/:councilId(\\d+)/communities/:communityId(\\d+)',
                    name: 'communityDirectorCouncilCommunity',
                    component: () =>
                        import("@/pages/communityOrganizationBrowse"),
                    props: true,
                    meta: { organizationBrowseReturnRoute: 'communityDirectorCouncilCommunities' },
                },
                {
                    path: 'director/live-application',
                    name: 'communityDirectorLive',
                    component: () =>
                        import("@/pages/communityLiveApplication"),
                    props: { role: 'director' },
                    children: [
                        {
                            path: 'records',
                            name: 'communityDirectorLiveRecords',
                            component: () =>
                                import("@/pages/communityLiveRecords"),
                        },
                    ],
                },
                {
                    path: 'council',
                    name: 'communityCouncil',
                    component: () =>
                        import("@/pages/communityBoard"),
                    props: { role: 'councilMember' },
                },
                {
                    path: 'council/assessment',
                    name: 'communityCouncilAssessment',
                    component: () =>
                        import("@/pages/assetRecords"),
                    props: { assessmentTargetType: 2 },
                    meta: { assessmentReturnRoute: 'communityCouncil' },
                },
                {
                    path: 'council/communities/:communityId(\\d+)',
                    name: 'communityCouncilCommunity',
                    component: () =>
                        import("@/pages/communityOrganizationBrowse"),
                    props: true,
                    meta: { organizationBrowseReturnRoute: 'communityCouncil' },
                },
                {
                    path: 'council/live-application',
                    name: 'communityCouncilLive',
                    component: () =>
                        import("@/pages/communityLiveApplication"),
                    props: { role: 'councilMember' },
                    children: [
                        {
                            path: 'records',
                            name: 'communityCouncilLiveRecords',
                            component: () =>
                                import("@/pages/communityLiveRecords"),
                        },
                    ],
                },
            ],
        },
        // 资产
        {
            path: '/assets',
            name: 'assets',
            component: () =>
                import("@/pages/assets"),
        },
        // 资产充值
        {
            path: '/assets/:assetId/recharge',
            name: 'assetRecharge',
            component: () =>
                import("@/pages/assetRecharge"),
        },
        // 资产提现
        {
            path: '/assets/:assetId/withdraw',
            name: 'assetWithdraw',
            component: () =>
                import("@/pages/assetWithdraw"),
        },
        // 资产划转
        {
            path: '/assets/:assetId/transfer',
            name: 'assetTransfer',
            component: () =>
                import("@/pages/assetTransfer"),
        },
        // 会员之间互转
        {
            path: '/assets/:assetId/member-transfer',
            name: 'assetMemberTransfer',
            component: () =>
                import("@/pages/assetMemberTransfer"),
        },
        // 资产流水、提现记录、划转记录与互转记录
        {
            path: '/assets/records',
            name: 'assetRecords',
            component: () =>
                import("@/pages/assetRecords"),
        },
        // 代币资产详情
        {
            path: '/assets/:assetId',
            name: 'assetDetail',
            component: () =>
                import("@/pages/assetDetail"),
        },
        // 我的
        {
            path: '/mine',
            name: 'mine',
            component: () =>
                import("@/pages/mine"),
        },
        // 我的入金订单记录
        {
            path: '/mine/deposit-orders',
            name: 'depositOrders',
            component: () =>
                import("@/pages/depositOrders"),
        },
        // 我的谷歌验证器设置
        {
            path: '/mine/google-authenticator',
            name: 'googleAuthenticator',
            component: () =>
                import("@/pages/googleAuthenticator"),
        },
        // 设置
        {
            path: '/settings',
            name: 'settings',
            component: () =>
                import("@/pages/settings"),
        },
        // 公告
        {
            path: '/noticeList',
            name: 'noticeList',
            component: () =>
                import("@/pages/noticeList"),
        },
        // 公告详情
        {
            path: '/noticeDetail',
            name: 'noticeDetail',
            component: () =>
                import("@/pages/noticeDetail"),
        },

    ]
})


// 登录拦截：未登录时统一先进入启动页，由启动页判断钱包环境并选择登录方式。
router.beforeEach((to, from, next) => {
    const hasToken = Boolean(localStorage.getItem('token'))
    const isPublicRoute = to.matched.some(record => record.meta && record.meta.public)
    const isGuestOnlyRoute = to.matched.some(record => record.meta && record.meta.guestOnly)
    const isAddAccountLogin = to.name === 'login'
        && String(to.query.addAccount || '') === '1'

    if (hasToken) {
        // 已登录用户不再进入登录、注册和忘记密码页面。
        if (isGuestOnlyRoute && !isAddAccountLogin) {
            next({ name: 'index' })
            return
        }
        next()
        return
    }

    if (isPublicRoute) {
        next()
        return
    }

    next({
        name: 'startup',
        query: { redirect: to.fullPath },
    })
});


// 解决跳转相同路由报错问题
const routerPush = Router.prototype.push
Router.prototype.push = function push(location) {
    return routerPush.call(this, location).catch(error => error)
}
export default router;
