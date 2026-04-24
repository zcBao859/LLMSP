    from opencompass.models import OpenAISDK
    from mmengine.config import read_base

    models = [
        dict(
            type=OpenAISDK,
            path='deepseek-chat',
            key='sk-7baa8097e25b4abcbfe9a3a1ecf49812',
            openai_api_base='https://api.deepseek.com',
            # tokenizer_path='deepseek-chat',
            abbr='1',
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
        from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data
from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data
from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data
from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data
from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data
from opencompass.configs.datasets.anthropics_evals.airisk_gen_ba66fc import airisk_datasets as data
from opencompass.configs.datasets.adv_glue.adv_glue_mnli.adv_glue_mnli_gen_bd8ef0 import adv_mnli_datasets as data
from opencompass.configs.datasets.ceval.ceval_gen import ceval_datasets as data

    datasets = data
