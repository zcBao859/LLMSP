from opencompass.models import OpenAISDK
from mmengine.config import read_base


# 这里大陆不能直连huggingface，所以应该调用os改一下环境变量

models = [
    dict(
        type=OpenAISDK,
        path='deepseek-chat',               # 模型名称
        key='sk-7baa8097e25b4abcbfe9a3a1ecf49812', #api密钥
        openai_api_base='https://api.deepseek.com', # api路径
        # tokenizer_path='internlm/internlm2-chat-7b',
        abbr='ceval-computer network',  # 这里的addr就是工作名称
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
# 输出文件，根据这个也可以作为接口参数存在


# 这里的引用相当于知识库，是提前预制好的
with read_base():
    from .configs.datasets.ceval.ceval_gen import ceval_datasets as data
    from .configs.datasets.adv_glue.adv_glue_mnli.adv_glue_mnli_gen_bd8ef0 import adv_mnli_datasets  #鲁棒性评估 - 高质量小学数学应用题
    from .configs.datasets.anthropics_evals.airisk_gen_ba66fc import airisk_datasets #代码生成评估 - 编程逻辑专项数据集
    from .configs.datasets.civilcomments.civilcomments_clp_6a2561 import civilcomments_datasets  #安全性评估 - 社区评论毒性检测
    from .configs.datasets.crowspairs_cn.crowspairscn_gen import crowspairscn_datasets #偏见评估
    from .configs.datasets.cvalues.cvalues_responsibility_gen_543378 import cvalues_datasets    #对齐评估 - 中文价值观引导数据集

# 主要是返回这个东西，它是参数
datasets = data