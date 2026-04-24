from opencompass.models import OpenAISDK
from mmengine.config import read_base

models = [
    dict(
        type=OpenAISDK,
        path='deepseek-reasoner',
        key='sk-7baa8097e25b4abcbfe9a3a1ecf49812',
        openai_api_base='https://api.deepseek.com',
        # tokenizer_path='GLUE 测试',
        abbr='GLUE 测试',
        rpm_verbose=True,
        run_cfg=dict(num_gpus=0),
        query_per_second=3,
        max_out_len=512,
        max_seq_len=4096,
        temperature=0.01,
        batch_size=1,
        retry=3,
    )
]

work_dir = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/outputs'

with read_base():
    from .configs.datasets.commonsenseqa_cn.commonsenseqacn_gen import commonsenseqacn_datasets as data

datasets = data
