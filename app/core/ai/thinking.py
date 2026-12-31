"""Chat Completions thinking policy shared by settings, dispatch and the UI."""
from dataclasses import dataclass

FLASH_ALIAS = 'deepseek/deepseek-flash'
FLASH_IDS = (FLASH_ALIAS, 'deepseek-v4.1-flash-1214')
TOKENHUB_PROVIDERS = ('tokenhub', 'tokenhub-sg')
THINKING_LEVELS = ('default','disabled','enabled','minimal','low','medium','high','xhigh','max')
LHM = ('low','high','max')


@dataclass(frozen=True)
class ThinkingProfile:
    protocol: str
    levels: tuple = ()
    can_disable: bool = True
    uncertain: bool = False

    def public(self):
        return dict(levels=self.levels, canDisable=self.can_disable,
                    uncertain=self.uncertain, protocol=self.protocol)

    def validate(self, level):
        if level == 'default':
            return
        if level == 'disabled':
            if not self.can_disable:
                raise ValueError('此模型始终开启思考，无法关闭')
        elif level not in (self.levels or ('enabled',)):
            raise ValueError('此模型不支持所选思考强度，请重新选择')

    def options(self, level):
        self.validate(level)
        if level == 'default':
            return {}
        on = level != 'disabled'
        if self.protocol == 'enable_thinking':
            return {'enable_thinking': on}
        if self.protocol == 'effort':
            return {'reasoning_effort': level if on else 'none'}
        result = {'thinking': {'type': 'enabled' if on else 'disabled'}}
        if on and self.levels:
            result['reasoning_effort'] = level
        return result


def profile(model, provider):
    name = model.lower().split('/')[-1]
    if provider in TOKENHUB_PROVIDERS:
        if model in FLASH_IDS or name.startswith(('deepseek-v4.1-flash','deepseek-v4-pro')):
            return ThinkingProfile('thinking', LHM)
        if name in ('hy4','hy4-flash','hy3'):
            return ThinkingProfile('thinking', ('low','high') if name=='hy3' else ('high',))
        if name == 'glm-5.2':
            return ThinkingProfile('thinking', ('minimal','low','medium','high','xhigh','max'))
        if name in ('glm-5.3','glm-5.3-flash','glm-5.3-flashx','glm-5.4','kimi-k3','kimi-k2.8-preview'):
            return ThinkingProfile('effort', LHM, can_disable=False)
        if name.startswith('kimi-k3.1'):
            return ThinkingProfile('effort', LHM, can_disable=False, uncertain=True)
        if name in ('kimi-k2.7-code','kimi-k2.7-code-highspeed','minimax-m2.7'):
            return ThinkingProfile('thinking', can_disable=False)
        if name in ('kimi-k2.6','minimax-m3'):
            return ThinkingProfile('thinking')
        if name.startswith('qwen3.5'):
            return ThinkingProfile('enable_thinking')
    # Unlisted models can opt in. Do not silently retry a rejected request.
    if provider == 'openai':
        if name.startswith(('o1','o3','o4')):
            return ThinkingProfile('effort', ('low','medium','high'), can_disable=False)
        return ThinkingProfile('effort', ('minimal','low','medium','high','xhigh'), uncertain=True)
    return ThinkingProfile('effort', ('low','medium','high','xhigh','max'), uncertain=True)


def selection(config, model, provider):
    # The former single setting was scoped to exactly these two TokenHub IDs.
    legacy = config.get('thinking','default') if provider in TOKENHUB_PROVIDERS and model in FLASH_IDS else 'default'
    return config.get('thinkingByModel',{}).get(model, legacy)


def generation_options(model, provider, level, limit, probe=False):
    options = {} if limit is None else {'max_tokens': limit}
    if probe:
        if provider in TOKENHUB_PROVIDERS and model in FLASH_IDS:
            options.update(thinking={'type':'disabled'},response_format={'type':'json_object'})
        return options
    options.update(profile(model, provider).options(level))
    return options
