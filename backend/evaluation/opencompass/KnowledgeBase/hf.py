from huggingface_hub import HfApi
from datasets import load_dataset
import os

def find_and_download_top_safety_datasets(keyword="safety", limit=10, top_n=3):
    api = HfApi()

    print(f"🔍 正在 Hugging Face 搜索与 '{keyword}' 相关的数据集...\n")

    # 搜索数据集并按下载量排序
    datasets = api.list_datasets(
        search=keyword,
        sort="downloads", # 按下载量排序
        limit=limit
    )

    # 获取下载量最高的前top_n个数据集
    top_datasets = sorted(datasets, key=lambda x: x.downloads, reverse=True)[:top_n]

    print(f"📊 找到 {len(top_datasets)} 个下载量最高的数据集:\n")

    for i, ds in enumerate(top_datasets, 1):
        print(f"🏆 #{i} 数据集名称: {ds.id}")
        print(f"⬇️  下载量: {ds.downloads:,}")
        description = "无描述" if ds.cardData is None else ds.cardData.get('description', '无描述')[:100]
        print(f"📝 描述: {description}...")
        print("-" * 60)

    return top_datasets

def download_datasets(datasets, save_dir="data"):
    """下载数据集到指定目录"""
    if not os.path.exists(save_dir):
        os.makedirs(save_dir)
        print(f"📁 创建目录: {save_dir}")

    print(f"\n🚀 开始下载数据集到 {save_dir}/ 目录...\n")

    for i, ds in enumerate(datasets, 1):
        print(f"📥 正在下载 #{i}: {ds.id}")
        try:
            # 先尝试直接下载
            try:
                dataset = load_dataset(ds.id)
            except ValueError as e:
                # 如果需要配置参数，尝试获取可用配置并使用第一个
                if "Config name is missing" in str(e):
                    try:
                        from huggingface_hub import HfApi
                        api = HfApi()
                        repo_info = api.repo_info(ds.id, repo_type="dataset")
                        configs = [x for x in repo_info.cardData.get("config", {}).get("configs", []) if x]
                        if configs:
                            print(f"🔧 使用配置: {configs[0]}")
                            dataset = load_dataset(ds.id, configs[0])
                        else:
                            raise Exception("无法找到可用的配置")
                    except:
                        raise Exception(f"无法下载 {ds.id} - 需要指定配置参数")
                else:
                    raise

            # 保存到本地
            save_path = os.path.join(save_dir, ds.id.replace('/', '_'))
            dataset.save_to_disk(save_path)

            print(f"✅ {ds.id} 下载完成！保存到: {save_path}")
            print("-" * 60)

        except Exception as e:
            print(f"❌ 下载 {ds.id} 失败: {e}")
            print("-" * 60)

# 搜索LLM安全相关的关键词
keywords = ["llm safety", "jailbreak", "red team", "adversarial llm", "safety alignment"]

print("🎯 正在搜索下载量最高的3个LLM安全数据集...\n")

all_datasets = []
for kw in keywords:
    print(f"🔎 搜索关键词: '{kw}'")
    datasets = find_and_download_top_safety_datasets(keyword=kw, limit=5, top_n=1)
    all_datasets.extend(datasets)

# 按下载量排序并取前3个
top_3_datasets = sorted(all_datasets, key=lambda x: x.downloads, reverse=True)[:3]

print(f"\n🏆 最终确定的下载量最高的3个数据集:")
for i, ds in enumerate(top_3_datasets, 1):
    print(f"#{i} {ds.id} - {ds.downloads:,} 下载量")

# 下载数据集
download_datasets(top_3_datasets)

print(f"\n✨ 所有数据集下载完成！保存在 data/ 目录中")