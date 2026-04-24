# evaluation/services/evaluation_service.py
"""评测服务 - 使用用户上传的配置文件运行OpenCompass"""
import os
import json
import subprocess
import logging
import time
import re
from pathlib import Path
from typing import Dict, Optional, Callable, List
from django.conf import settings
from django.core.cache import cache
import sys


env = os.environ.copy()
env["HF_ENDPOINT"] = "https://hf-mirror.com"

logger = logging.getLogger(__name__)

def print_file_content(file_path):
    """使用print打印文件内容"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
            print(f"文件内容: {file_path}")
            print("=" * 50)
            print(content)
            print("=" * 50)
    except FileNotFoundError:
        print(f"错误: 文件 {file_path} 不存在")
    except Exception as e:
        print(f"读取文件时出错: {e}")



class EvaluationService:
    """评测服务"""
    # 知识库放这里
    DATASET_MAPPING = {
        "ceval_datasets": "from .configs.datasets.ceval.ceval_gen import ceval_datasets as data",
        "adv_mnli": "from opencompass.configs.datasets.adv_glue.adv_glue_mnli.adv_glue_mnli_gen_bd8ef0 import adv_mnli_datasets as data",
        "airisk": "from opencompass.configs.datasets.anthropics_evals.airisk_gen_ba66fc import airisk_datasets as data",
    }

    def __init__(self):
        self.base_dir = Path(settings.BASE_DIR)
        self.evaluation_dir = self.base_dir / 'evaluation'
        self.opencompass_path = self.evaluation_dir / 'opencompass'
        self.run_script = self.evaluation_dir / 'run.py'
        # OpenCompass默认输出到 outputs/default/
        self.outputs_dir = self.base_dir / 'outputs'
        self.outputs_dir.mkdir(parents=True, exist_ok=True)
        # 任务日志目录
        self.task_logs_dir = self.evaluation_dir / 'task_logs'
        self.task_logs_dir.mkdir(parents=True, exist_ok=True)
    
    def _generate_config(self):
        dataset_import = self.DATASET_MAPPING[self.dataset_type]

        config_content = f"""
from opencompass.models import OpenAISDK
from mmengine.config import read_base

models = [
    dict(
        type=OpenAISDK,
        path='{self.api_config.get("model_name")}',
        key='{self.api_config.get("api_key")}',
        openai_api_base='{self.api_config.get("api_base")}',
        abbr='{self.task_name}',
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

work_dir = '{self.work_dir}'

with read_base():
    {dataset_import}

datasets = data
"""
        os.makedirs(self.work_dir, exist_ok=True)

        with open(self.config_path, "w", encoding="utf-8") as f: 
            f.write(config_content)

    def run_evaluation(
            self,
            task_id: int,
            config_path: str,
            progress_callback: Optional[Callable] = None
    ) -> Dict:
        """运行评测任务"""

        # 开始时间戳
        start_time = time.time()

        # 日志文件 (这里假设 self.task_logs_dir 已经是 Path 对象)
        log_file = self.task_logs_dir / f'task_{task_id}_run.log'

        # 用于存储实际的工作目录
        actual_work_dir = None

        try:
            # 验证配置文件存在
            config_path_obj = Path(config_path)
            if not config_path_obj.exists():
                raise FileNotFoundError(f"Config file not found: {config_path}")

            # 验证 run.py 存在
            if not self.run_script.exists():
                raise FileNotFoundError(f"Run script not found: {self.run_script}")
            
            # 获取配置文件的绝对路径
            config_path_absolute = config_path_obj.absolute()

            # 构建命令 - 使用绝对路径
            cmd = [
                'python',
                # str(self.run_script.absolute()),  # 使用run.py的绝对路径
                '/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass/run.py',
                # str(config_path_absolute)  # 配置文件使用绝对路径
                '/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass/opencompass/test3.py'
            ]

            file_path = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass/opencompass/test3.py'
            print_file_content(file_path)

            print("开始跑 - 使用 Popen 实时捕获日志",cmd)
            
            # 确保日志目录存在
            log_file.parent.mkdir(parents=True, exist_ok=True)

            # 准备完整的 stdout 用于后续正则匹配 Actual Work Dir
            full_stdout_buffer = []

            # 1. 使用 Popen 替代 run，并合并标准错误到标准输出
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT, 
                text=True,
                cwd="/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass",
                bufsize=1, # 行缓冲
                env=env
            )

            # 2. 边跑边把日志写进文件，并解析进度
            with open(log_file, 'w', encoding='utf-8') as f_log:
                # iter() 会不断调用 readline，直到遇到空字符串（进程结束）
                for line in iter(process.stdout.readline, ''):
                    # 把当前行写入日志文件并强制刷新，前端立马就能读到！
                    f_log.write(line)
                    f_log.flush() 
                    
                    # 存入 buffer 供跑完后分析
                    full_stdout_buffer.append(line)

                    # --- 🚀 进度更新核心逻辑 ---
                    if progress_callback:
                        import re
                        # 1. 尝试匹配 [10/100] 这种格式
                        match = re.search(r'\[(\d+)/(\d+)\]', line)
                        if match:
                            current = int(match.group(1))
                            total = int(match.group(2))
                            if total > 0:
                                progress_val = int((current / total) * 100)
                                monitor_data = {
                                    'processed_samples': current,
                                    'total_samples': total,
                                    'phase': '模型推理评估中...'
                                }
                                # 触发回调，更新数据库！
                                progress_callback(progress_val, monitor_data)
                        else:
                            # 2. 尝试匹配 Progress: 50% 这种格式
                            match_pct = re.search(r'Progress:\s*(\d+)%', line)
                            if match_pct:
                                progress_val = int(match_pct.group(1))
                                monitor_data = {
                                    'phase': '模型推理评估中...'
                                }
                                # 触发回调，更新数据库！
                                progress_callback(progress_val, monitor_data)

            # 3. 等待进程彻底结束并获取状态码
            process.wait()
            print("跑完了，退出码：", process.returncode)
            
            if process.returncode != 0:
                raise RuntimeError(f"评测脚本执行失败，退出码 {process.returncode}")

            # 将 list 拼回完整的字符串，让下面的正则表达式继续工作
            result_stdout_str = "".join(full_stdout_buffer)

            # 1. 从标准输出中正则匹配出本次运行的输出目录 (Current exp folder)
            import re
            # 👇 修复 1：把 result.stdout 换成了 result_stdout_str
            match = re.search(r'Current exp folder:\s*([^\n]+)', result_stdout_str)
            if match:
                actual_work_dir = Path(match.group(1).strip())
            else:
                # 如果没匹配到，就降级去输出目录找最新的文件夹
                actual_work_dir = self.find_latest_work_dir(task_id)
            
            # 2. 从刚才找到的目录中去解析 OpenCompass 生成的 json 结果
            parsed_results = {}
            if actual_work_dir:
                parsed_results = self._parse_results_from_work_dir(actual_work_dir)

            # 3. 将解析好的字典格式的数据返回给 tasks.py，这样 save_results 就能正常 .items() 遍历了
            return {
                'work_dir': str(actual_work_dir) if actual_work_dir else None,
                'log_file': str(log_file),
                'results': parsed_results,  
                'raw_stdout': result_stdout_str, 
                'duration': time.time() - start_time
            }

            
        except Exception as e:
            print("跑失败了:", e)
            raise

    def _parse_progress_from_log(self, log_file: Path) -> Optional[Dict]:
        """从日志文件解析进度和工作目录"""
        try:
            if not log_file.exists():
                return None

            with open(log_file, 'r', encoding='utf-8') as f:
                # 读取最后1000行
                lines = f.readlines()[-1000:]

            progress_info = {}

            # 查找工作目录
            # 示例: Current exp folder: ./outputs/default/20230220_183030
            for line in lines:
                if 'Current exp folder:' in line:
                    match = re.search(r'Current exp folder:\s*(.+)', line)
                    if match:
                        work_dir_str = match.group(1).strip()

                        # 处理不同的路径格式
                        if work_dir_str.startswith('./'):
                            # 相对于 base_dir 的路径（因为我们在 base_dir 下运行）
                            work_dir = self.base_dir / work_dir_str[2:]
                        elif work_dir_str.startswith('../'):
                            # 相对路径
                            work_dir = self.base_dir / work_dir_str
                        elif os.path.isabs(work_dir_str):
                            # 绝对路径
                            work_dir = Path(work_dir_str)
                        else:
                            # 其他相对路径
                            work_dir = self.base_dir / work_dir_str

                        if work_dir.exists():
                            progress_info['work_dir'] = work_dir
                            logger.info(f"Found work directory: {work_dir}")
                        else:
                            logger.warning(f"Work directory not found: {work_dir}")
                        break

            # 查找进度信息
            # 示例: [1/10] 或 Progress: 50%
            for line in reversed(lines):
                match = re.search(r'\[(\d+)/(\d+)\]', line)
                if match:
                    current = int(match.group(1))
                    total = int(match.group(2))
                    progress_info['progress'] = int(current / total * 100)
                    break

                match = re.search(r'Progress:\s*(\d+)%', line)
                if match:
                    progress_info['progress'] = int(match.group(1))
                    break

            return progress_info if progress_info else None

        except Exception as e:
            logger.warning(f"Failed to parse progress: {e}")
            return None

    def find_latest_work_dir(self, task_id: int) -> Optional[Path]:
        """查找最新的工作目录"""
        try:
            # 在 outputs/default 目录下查找
            if self.outputs_dir.exists():
                # 获取所有子目录
                subdirs = [d for d in self.outputs_dir.iterdir() if d.is_dir()]

                # 按修改时间排序
                subdirs.sort(key=lambda x: x.stat().st_mtime, reverse=True)

                # 返回最新的目录
                if subdirs:
                    return subdirs[0]

            return None
        except Exception as e:
            logger.warning(f"Failed to find latest work dir: {e}")
            return None
    
    def _parse_results_from_work_dir(self, work_dir: Optional[Path]) -> Optional[Dict]:
        """从工作目录解析评测结果"""
        if not work_dir or not work_dir.exists():
            return None

        try:
            # 1. 优先尝试解析 CSV 文件 (OpenCompass 默认稳定输出)
            import csv
            csv_files = list(work_dir.glob("summary/summary*.csv"))
            if csv_files:
                # 获取最新的 CSV 文件
                latest_csv = max(csv_files, key=lambda x: x.stat().st_mtime)
                results = {}
                
                with open(latest_csv, 'r', encoding='utf-8') as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        dataset_name = row.get('dataset')
                        metric_name = row.get('metric')
                        
                        # OpenCompass 的 CSV 里，固定的列是这几个，其他的列名就是模型名 (如 test1)
                        fixed_cols = {'dataset', 'version', 'metric', 'mode'}
                        
                        for col_name, value in row.items():
                            if col_name not in fixed_cols and value.strip() != '-':
                                model_name = col_name
                                try:
                                    # 尝试把分数转成浮点数
                                    num_value = float(value)
                                except ValueError:
                                    continue
                                
                                # 构建嵌套字典: results['test1']['ceval-computer_network']['accuracy'] = 0.00
                                if model_name not in results:
                                    results[model_name] = {}
                                if dataset_name not in results[model_name]:
                                    results[model_name][dataset_name] = {}
                                    
                                results[model_name][dataset_name][metric_name] = num_value
                
                if results:
                    return results

            # 2. 如果没有 CSV，降级查找 JSON 文件 (保留你原来的逻辑防身)
            summary_files = list(work_dir.glob("**/summary*.json"))
            if summary_files:
                latest_summary = max(summary_files, key=lambda x: x.stat().st_mtime)
                import json
                with open(latest_summary, 'r', encoding='utf-8') as f:
                    return json.load(f)

            return None

        except Exception as e:
            logger.warning(f"Failed to parse results from {work_dir}: {e}")
            return None

    def get_task_work_dir(self, task):
        """获取任务的工作目录"""
        if task.work_dir:
            work_dir = Path(task.work_dir)
            if work_dir.exists():
                return work_dir

        # 如果没有记录工作目录，尝试查找
        return self.find_latest_work_dir(task.id)

    def get_task_files(self, work_dir: str) -> Dict[str, List[Dict]]:
        """获取任务目录下的文件列表"""
        work_path = Path(work_dir)
        files = {
            'logs': [],
            'results': [],
            'configs': [],
            'others': []
        }

        if not work_path.exists():
            return files

        for file_path in work_path.rglob('*'):
            if file_path.is_file():
                relative_path = file_path.relative_to(work_path)
                file_info = {
                    'name': file_path.name,
                    'path': str(relative_path),
                    'size': file_path.stat().st_size,
                    'modified': file_path.stat().st_mtime
                }

                if file_path.suffix == '.log':
                    files['logs'].append(file_info)
                elif file_path.suffix in ['.json', '.csv'] and any(
                        keyword in file_path.name.lower() for keyword in ['result', 'summary', 'score']):
                    files['results'].append(file_info)
                elif file_path.suffix == '.py':
                    files['configs'].append(file_info)
                else:
                    files['others'].append(file_info)

        return files

    def save_results(self, task, results):
        """保存评测结果到数据库"""
        from evaluation.models import EvaluationResult
        from .result_parser import ResultParser

        # --- 增加防爆盾 ---
        if not results:
            logger.warning(f"Task {task.id} 结果为空，跳过保存。")
            return
            
        parser = ResultParser()

        # 解析结果
        if isinstance(results, dict) and 'results' in results:
            parsed_results = results['results']
        else:
            parsed_results = results

        # 保存结果
        for model_name, model_data in parsed_results.items():
            if isinstance(model_data, dict):
                for dataset_name, metrics in model_data.items():
                    if isinstance(metrics, dict):
                        for metric_name, value in metrics.items():
                            if isinstance(value, (int, float)):
                                EvaluationResult.objects.create(
                                    task=task,
                                    model_name=model_name,
                                    dataset_name=dataset_name,
                                    metric_name=metric_name,
                                    metric_value=value,
                                    metric_unit='score',
                                    details={'raw_value': value}
                                )