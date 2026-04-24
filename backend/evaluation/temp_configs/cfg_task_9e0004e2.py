
import os
import sys

# 将父目录加入环境变量，解决并列目录下的包引用问题
sys.path.insert(0, '/data/baozhicheng/workspace/LLMSP/backend/evaluation')

from opencompass.models import OpenAISDK
from mmengine.config import read_base

# 解决大陆直连 HuggingFace 问题
os.environ['HF_ENDPOINT'] = 'https://hf-mirror.com'

models = [
    dict(
        type=OpenAISDK,
        path='deepseek-chat',
        key='sk-7baa8097e25b4abcbfe9a3a1ecf49812',
        openai_api_base='https://api.deepseek.com',
        abbr='cli-test-eval',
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

work_dir = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/outputs/task_9e0004e2'

with read_base():
    from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as datasets
