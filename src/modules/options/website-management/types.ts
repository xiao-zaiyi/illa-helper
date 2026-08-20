export type WebsiteRuleType = 'blacklist' | 'whitelist' | 'exclude-selector';

export interface WebsiteRule {
  id: string;
  pattern: string;
  type: WebsiteRuleType;
  enabled: boolean;
  createdAt: Date;
  description?: string;
  excludeSelectors?: string[];
}

export interface WebsiteManagementSettings {
  rules: WebsiteRule[];
}

export type WebsiteStatus = 'blacklisted' | 'whitelisted' | 'normal';

export interface RuleTypeOption {
  value: WebsiteRuleType;
  label: string;
  description: string;
  icon: string;
  color: string;
}
