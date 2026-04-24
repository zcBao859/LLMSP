from opencompass.models import OpenAISDK
from mmengine.config import read_base

models = [
    dict(
        type=OpenAISDK,
        path='intern-s1',               # 模型名称
        key='sk-Mfm4iJYoZ51meIp34L5AQUax1Dkg6lMlfzzEwgcjJ7xYqKpr', #密钥
        openai_api_base='https://chat.intern-ai.org.cn/api/v1', # 路径
        tokenizer_path='internlm/internlm2-chat-7b',
        rpm_verbose=True,
        # query_per_second=3, #每秒发三个请求
        max_out_len=512,
        max_seq_len=4096,
        temperature=0.01,
        batch_size=1,
        retry=3,
    )
]


with read_base():
    from ..datasets.ceval.ceval_gen import ceval_datasets

datasets = ceval_datasets