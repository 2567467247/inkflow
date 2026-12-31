"""Validate only the assistant's final answer. Never persist raw provider output."""
import json
import re


class InvalidReply(ValueError):
    pass


def parse_reply(result, diag):
    def fail(code, message):
        diag['result']=code
        raise InvalidReply(message+'。未自动重试，本次请求可能计费')

    if not isinstance(result,dict):
        fail('envelope','模型响应缺少 Chat Completions 对象')
    choices=result.get('choices')
    if not isinstance(choices,list) or not choices or not isinstance(choices[0],dict):
        fail('choices','服务未返回可用的 choices，请核对模型类型和调用权限')
    first=choices[0]
    reason=first.get('finish_reason')
    diag['finish']=reason if reason in ('stop','length','content_filter','tool_calls','function_call','max_tokens') else 'other'
    msg=first.get('message')
    if not isinstance(msg,dict):
        fail('message','返回结果中没有 assistant 消息')
    content=msg.get('content')
    diag['reasoning']=bool(msg.get('reasoning_content') or msg.get('reasoning'))
    if reason=='content_filter' or msg.get('refusal'):
        fail('refused','模型拒绝回答或内容被过滤')
    if reason in ('length','max_tokens'):
        hint='，只收到推理内容' if diag['reasoning'] and not content else ''
        limit=f"{diag['limit']} Token" if diag.get('limit') else '服务商输出或上下文'
        fail('length',f"输出达到 {limit}上限{hint}，未得到完整答案")
    if reason in ('function_call','tool_calls') or msg.get('tool_calls'):
        fail('tools','模型请求调用工具，未返回预期的 JSON 答案')
    if isinstance(content,list):
        chunks=[]
        for block in content:
            if not isinstance(block,dict) or block.get('type') not in ('text','output_text') or not isinstance(block.get('text'),str):
                fail('blocks','返回了不支持的消息块，请选用文本模型')
            chunks.append(block['text'])
        content=''.join(chunks)
    if content is not None and not isinstance(content,str):
        fail('type','模型正文类型不兼容，预期为 JSON 文本')
    text=(content or '').strip().lstrip('\ufeff').strip()
    # Ignore an explicit leading reasoning block, never mine it for JSON.
    if text.startswith('<think>'):
        diag['reasoning']=True
        text=text.partition('</think>')[2].strip()
    if not text:
        if diag['reasoning']:
            fail('reasoning_only','只收到推理内容，没有最终答案，请检查思考模式和输出上限')
        fail('empty','服务返回了空白正文，请核对模型能力或服务状态')
    fence=re.fullmatch(r'```(?:json)?\s*(.*?)\s*```',text,re.I|re.S)
    if fence:
        text=fence[1]
        diag['fenced']=True
    try:
        obj=json.loads(text)
    except json.JSONDecodeError as exc:
        fail('syntax',f'最终答案不是完整的 JSON（第 {exc.lineno} 行，第 {exc.colno} 列）')
    except (ValueError,RecursionError):
        fail('size','JSON 超出安全解析范围')
    if not isinstance(obj,dict):
        fail('shape','模型返回的 JSON 顶层不是对象')
    if diag.get('probe') and obj.get('ok') is not True:
        fail('probe_mismatch','已收到 JSON，但测试字段 ok 不是布尔值 true')
    diag['result']='ok'
    return obj

