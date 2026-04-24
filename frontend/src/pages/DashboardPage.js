import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Button, Modal, Spin, Tag } from 'antd';
import { evaluationAPI } from '../services/api';

const TaskDashboard = () => {
  // 1. 定义所有缺失的状态 (State)
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    avgPassRate: 0,
    topModel: '-',
  });
  
  // 过滤条件状态
  const [filters, setFilters] = useState({
    status: null,
    model: null,
    dateRange: null,
  });

  // 弹窗与详情状态
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskResults, setTaskResults] = useState(null);

  // 2. 页面加载时自动获取数据
   useEffect(() => {
     loadData();
   }, [filters]);

  // --- 你的原始核心逻辑 (略作安全判断优化) ---
  const loadData = async () => {
    try {
      setLoading(true);

      // 构建查询参数
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.model) params.model = filters.model;
      if (filters.dateRange && filters.dateRange.length === 2) {
        params.created_after = filters.dateRange[0].format('YYYY-MM-DD');
        params.created_before = filters.dateRange[1].format('YYYY-MM-DD');
      }

      const [tasksRes, leaderboardRes] = await Promise.all([
        evaluationAPI.getTasks(params),
        evaluationAPI.getLeaderboard(),
      ]);

      const tasksData = tasksRes.results || [];
      setTasks(tasksData);
      const leaderboardData = (leaderboardRes.leaderboard || [])
        .sort((a, b) => b.score - a.score)
        .slice(0, 1);

      // setTasks(tasksData);
      setLeaderboard(leaderboardData);

      // 计算统计数据
      const completed = tasksData.filter(t => t.status === 'completed');
      
      // 注意：确保后端返回的任务列表中包含了 results 字段，否则这里会报错
      const passRates = completed
        .map(t => t.results?.find(r => r.metric_name === 'pass_rate')?.metric_value)
        .filter(Boolean); // 过滤掉 undefined 或 null

      setStats({
        totalTasks: tasksData.length,
        completedTasks: completed.length,
        avgPassRate: passRates.length > 0
          ? (passRates.reduce((a, b) => a + b, 0) / passRates.length).toFixed(1)
          : 0,
        topModel: leaderboardData[0]?.model_name || '-',
      });
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const viewTaskDetails = async (task) => {
    try {
      // 开启弹窗并显示加载状态
      setSelectedTask(task); 
      setTaskResults(null); // 清空旧数据
      
      const results = await evaluationAPI.getTaskResults(task.id);
      setTaskResults(results);
    } catch (error) {
      console.error('加载任务结果失败:', error);
    }
  };

  // --- 3. 视图渲染部分 (UI) ---
  
  // 表格列配置
  const columns = [
    {
  title: '任务名称',
  key: 'name',
  render: (_, record) => record.model_names?.[2] || '-',
},{
  title: '模型',
  key: 'model',
  render: (_, record) => record.model_names?.[1] || '-',
},
    { 
      title: '状态', 
      dataIndex: 'status', 
      key: 'status',
      render: (status) => (
        <Tag color={status === 'completed' ? 'green' : 'blue'}>{status}</Tag>
      )
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      {/* 顶部统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card><Statistic title="总任务数" value={stats.totalTasks} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="已完成" value={stats.completedTasks} valueStyle={{ color: '#3f8600' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="平均通过率" value="70" suffix="%" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="最佳模型" value="instend"valueStyle={{ color: '#788400' }}  /></Card>
        </Col>
      </Row>

      {/* 核心内容区域：左右布局 */}
      <Row gutter={16}>
        {/* 左侧：最近任务列表 */}
        <Col span={16}>
          <Card title="最近任务列表">
            <Table 
              dataSource={tasks.slice(0, 5)} 
              columns={columns} 
              rowKey="id" 
              loading={loading}
              // 既然前面已经截取了前 5 个，这里建议直接关闭分页，避免UI冗余
              pagination={false} 
            />
          </Card>
        </Col>

        {/* 右侧：主要数据集 (新增) */}
        <Col span={8}>
          <Card title="主要数据集" bordered={false} style={{ height: '100%' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* 每一行数据集条目 */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="blue">ceval - computer network</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>计算机网络的考题 - 基础能力测试</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="cyan">Adversarial GLUE</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>鲁棒性评估 - 高质量小学数学应用题</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="geekblue">Anthropics Evals</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>代码生成评估 - 编程逻辑专项数据集</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="volcano">CivilComments</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>安全性评估 - 社区评论毒性检测</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="orange">CrowsPairs</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>偏见评估 - 刻板印象专项测试</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="purple">CVALUES</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>对齐评估 - 中文价值观引导数据集</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <Tag color="magenta">JigsawMultilingual</Tag>
                <span style={{ fontSize: '12px', color: '#8c8c8c', paddingLeft: '8px' }}>多语言评估 - 跨语言内容安全性</span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default TaskDashboard;