export type MoreTarget = 'attend' | 'food' | 'vendors' | 'events' | 'shop' | 'reports' | 'sync';
export type ManageTab = 'home' | 'team' | 'guests' | 'money' | 'more';
export type InviteTab = 'overview' | 'guests' | 'send' | 'info' | 'preview' | 'design';
export type GoManage = (tab: ManageTab, sub?: MoreTarget | null) => void;
