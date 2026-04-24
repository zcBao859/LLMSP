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
