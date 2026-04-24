#!/usr/bin/env python3
# -*- coding: utf-8 -*-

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

if __name__ == "__main__":
    file_path = '/data/baozhicheng/workspace/LLMSP/backend/evaluation/opencompass/opencompass/test3.py'
    print_file_content(file_path)