import sys
# 1. 强行把 opencompass 的内部 configs 路径加入系统路径
oc_configs_path = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass/opencompass'
if oc_configs_path not in sys.path:
    sys.path.insert(0, oc_configs_path)


from opencompass.models import OpenAISDK
from mmengine.config import read_base
from opencompass.partitioners import SizePartitioner, NaivePartitioner
from opencompass.runners import SlurmRunner
from opencompass.runners import LocalRunner
from opencompass.tasks import OpenICLInferTask, OpenICLEvalTask


models = [
    dict(
        type=OpenAISDK,
        path='deepseek-chat',               # 模型名称
        key='sk-7baa8097e25b4abcbfe9a3a1ecf49812', #密钥
        openai_api_base='https://api.deepseek.com', # 路径
        # tokenizer_path='internlm/internlm2-chat-7b',
        abbr='ceval-computer_network',
        rpm_verbose=True,
        run_cfg=dict(num_gpus=0), # 资源需求（不需要 GPU）
        query_per_second=3, #每秒发三个请求
        max_out_len=512,
        max_seq_len=4096,
        temperature=0.01,
        batch_size=1,
        retry=3,
    )
]

work_dir = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/outputs'

with read_base():
    from configs.datasets.ceval.ceval_gen import ceval_datasets

datasets = ceval_datasets