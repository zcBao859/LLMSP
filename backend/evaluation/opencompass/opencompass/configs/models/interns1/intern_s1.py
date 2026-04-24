from opencompass.models import OpenAISDK
from opencompass.utils.text_postprocessors import extract_non_reasoning_content
from mmengine.config import read_base

api_meta_template = dict(
    round=[
        dict(role='HUMAN', api_role='HUMAN'),
        dict(role='BOT', api_role='BOT', generate=True),
    ],
),

models = [
    dict(
        abbr='intern-s1',
        key='sk-Mfm4iJYoZ51meIp34L5AQUax1Dkg6lMlfzzEwgcjJ7xYqKpr',
        openai_api_base='https://chat.intern-ai.org.cn/api/v1',
        type=OpenAISDK,
        path='chat/completions',
        temperature=0.7,
        meta_template=api_meta_template,
        query_per_second=1,
        batch_size=8,
        max_out_len=64000,
        max_seq_len=65536,
        openai_extra_kwargs={
            'top_p': 0.95,
        },
        retry=10,
        extra_body={
            'chat_template_kwargs': {'enable_thinking': True}
        },
        pred_postprocessor=dict(type=extract_non_reasoning_content),
    ),
]

# 配置数据集（只取每个子数据集的1个样本）
with read_base():
    from ...datasets.ceval.ceval_gen import ceval_datasets

datasets=ceval_datasets