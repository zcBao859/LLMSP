import pandas as pd
import requests
from bs4 import BeautifulSoup

# 目标页面 URL
url = "https://opencompass.readthedocs.io/zh-cn/latest/dataset_statistics.html"

# 添加请求头，伪装成浏览器，防止被服务器基础拦截
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

try:
    # 1. 发送 HTTP 请求获取网页内容
    response = requests.get(url, headers=headers)
    response.raise_for_status()  # 确保请求状态码是 200

    # 2. 使用 BeautifulSoup 解析 HTML
    soup = BeautifulSoup(response.text, 'html.parser')

    # 3. 找到第一个表格
    table = soup.find('table')

    if table:
        # 4. 提取表头
        headers = []
        for th in table.find('thead').find_all('th'):
            headers.append(th.text.strip())

        # 5. 提取表格数据，同时获取超链接
        data = []
        for row in table.find('tbody').find_all('tr'):
            row_data = []
            for cell in row.find_all(['td', 'th']):
                # 检查单元格中是否有超链接
                link = cell.find('a')
                if link and link.has_attr('href'):
                    # 如果有链接，存储链接文本和URL
                    cell_text = cell.text.strip()
                    link_url = link['href']
                    row_data.append(f"{cell_text} ({link_url})")
                else:
                    row_data.append(cell.text.strip())
            data.append(row_data)

        # 6. 创建 DataFrame
        df = pd.DataFrame(data, columns=headers)

        print(f"🎉 成功解析到 1 个表格！\n")
        print("=== 数据预览 (前 5 行) ===")
        print(df.head())

        # 7. 导出为 CSV 文件
        # 使用 utf-8-sig 编码，确保用 Windows 的 Excel 打开时中文不会乱码
        filename = "opencompass_datasets_with_links.csv"
        df.to_csv(filename, index=False, encoding="utf-8-sig")
        print(f"\n✅ 数据已成功保存到当前目录下的文件: {filename}")

    else:
        print("⚠️ 未能找到表格，请检查页面结构是否发生变动。")

except Exception as e:
    print(f"❌ 爬取过程中发生错误: {e}")