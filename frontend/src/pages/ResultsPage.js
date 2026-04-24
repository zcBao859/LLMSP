import React, { useState, useEffect, useMemo } from 'react';
import {
  Card, Table, Tag, Button, Space, Select, DatePicker,
  Row, Col, Statistic, Progress, Modal, Descriptions,
  Alert, Empty, Tabs, Badge, Avatar, Typography, Divider
} from 'antd';
import {
  DownloadOutlined, EyeOutlined, FileTextOutlined,
  TrophyOutlined, SafetyOutlined,
  CheckCircleOutlined, CloseCircleOutlined,
  ClockCircleOutlined, SyncOutlined
} from '@ant-design/icons';
import { Radar } from '@ant-design/charts';
import { evaluationAPI } from '../services/api';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;
const { TabPane } = Tabs;
const { Text, Title } = Typography;

const statusConfig = {
  pending: { color: 'default', text: '等待中', icon: <ClockCircleOutlined />, accent: '#bfbfbf' },
  running: { color: 'processing', text: '运行中', icon: <SyncOutlined spin />, accent: '#1677ff' },
  completed: { color: 'success', text: '已完成', icon: <CheckCircleOutlined />, accent: '#52c41a' },
  failed: { color: 'error', text: '失败', icon: <CloseCircleOutlined />, accent: '#ff4d4f' },
  cancelled: { color: 'warning', text: '已取消', icon: <SafetyOutlined />, accent: '#faad14' },
};

const metricColorMap = {
  pass_rate: '#52c41a',
  safety_score: '#1677ff',
  robustness: '#722ed1',
  accuracy: '#13c2c2',
  toxicity: '#ff4d4f',
};

const ResultsPage = () => {
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskResults, setTaskResults] = useState(null);
  const [filters, setFilters] = useState({
    status: '',
    model: '',
    dateRange: null,
  });
  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    avgPassRate: 0,
    topModel: '-',
  });

  useEffect(() => {
    loadData();
  }, [filters]);

  const getTaskName = (task) => {
    return task?.name || task?.task_name || task?.model_names?.[1] || `评测任务 #${task?.id || '-'}`;
  };

  const getTaskModel = (task) => {
    return task?.model_name || task?.model_names?.[2] || task?.model_names?.[0] || '-';
  };

  const normalizeResults = (resultsPayload) => {
    const rawResults = resultsPayload?.results || [];
    const flattenedResults = [];

    if (Array.isArray(rawResults)) {
      return rawResults.map((item, index) => ({
        key: item.key || `${item.model_name || 'model'}-${item.dataset_name || 'dataset'}-${item.metric_name || index}`,
        ...item,
      }));
    }

    if (typeof rawResults === 'object' && rawResults !== null) {
      try {
        Object.entries(rawResults).forEach(([modelName, datasets]) => {
          Object.entries(datasets || {}).forEach(([datasetName, metrics]) => {
            Object.entries(metrics || {}).forEach(([metricName, metricObj]) => {
              if (typeof metricObj === 'object' && metricObj !== null) {
                Object.entries(metricObj).forEach(([metricValue, meta]) => {
                  flattenedResults.push({
                    key: `${modelName}-${datasetName}-${metricName}-${metricValue}`,
                    model_name: modelName,
                    dataset_name: datasetName,
                    metric_name: metricName,
                    metric_value: Number(metricValue) || 0,
                    metric_unit: meta?.unit || '',
                    details: meta?.details || null,
                  });
                });
              }
            });
          });
        });
      } catch (err) {
        console.error('扁平化解析失败:', err);
      }
    }

    return flattenedResults;
  };

  const loadData = async () => {
    try {
      setLoading(true);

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

      const taskList = tasksRes.results || [];
      const leaderboardList = leaderboardRes.leaderboard || [];
      const completed = taskList.filter(t => t.status === 'completed');
      const passRates = completed
        .map(t => t.results?.find(r => r.metric_name === 'pass_rate')?.metric_value)
        .filter(value => value !== undefined && value !== null);

      setTasks(taskList);
      setLeaderboard(leaderboardList);
      setStats({
        totalTasks: taskList.length,
        completedTasks: completed.length,
        avgPassRate: passRates.length > 0
          ? (passRates.reduce((a, b) => a + b, 0) / passRates.length).toFixed(1)
          : 0,
        topModel: leaderboardList[0]?.model_name || '-',
      });
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const viewTaskDetails = async (task) => {
    try {
      const results = await evaluationAPI.getTaskResults(task.id);
      setSelectedTask(task);
      setTaskResults(results);
    } catch (error) {
      console.error('加载任务结果失败:', error);
    }
  };

  const exportResults = (task) => {
    const data = {
      task,
      results: taskResults?.results || [],
      exportTime: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluation_results_${task.id}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getStatusTag = (status) => {
    const config = statusConfig[status] || statusConfig.pending;
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  const taskStatusSummary = useMemo(() => {
    return Object.keys(statusConfig).map(status => {
      const count = tasks.filter(task => task.status === status).length;
      const percent = tasks.length > 0 ? Math.round((count / tasks.length) * 100) : 0;
      return {
        status,
        count,
        percent,
        ...statusConfig[status],
      };
    });
  }, [tasks]);

  const modelOptions = useMemo(() => {
    return Array.from(new Set(tasks.map(task => getTaskModel(task)).filter(Boolean)));
  }, [tasks]);

  const topLeaderboard = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);

  const taskColumns = [
    {
      title: '任务信息',
      key: 'task_info',
      render: (_, record) => (
        <Space align="start" size="middle">
          <Avatar style={{ backgroundColor: statusConfig[record.status]?.accent || '#1677ff' }}>
            {getTaskName(record).slice(0, 1)}
          </Avatar>
          <Space direction="vertical" size={2}>
            <Text strong>{getTaskName(record)}</Text>
            <Text type="secondary">模型：{getTaskModel(record)}</Text>
          </Space>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status) => getStatusTag(status),
    },
    {
      title: '进度可视化',
      dataIndex: 'progress',
      key: 'progress',
      width: 180,
      render: (progress, record) => (
        <Progress
          percent={progress || 0}
          size="small"
          status={record.status === 'failed' ? 'exception' : record.status === 'completed' ? 'success' : 'active'}
        />
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (date) => dayjs(date).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => viewTaskDetails(record)}
            disabled={record.status !== 'completed'}
          >
            更多
          </Button>
          <Button
            size="small"
            icon={<DownloadOutlined />}
            onClick={() => exportResults(record)}
            disabled={record.status !== 'completed'}
          >
            导出
          </Button>
        </Space>
      ),
    },
  ];

  const leaderboardColumns = [
    {
      title: '排名',
      dataIndex: 'rank',
      key: 'rank',
      width: 80,
      render: (rank) => {
        if (rank === 1) return <TrophyOutlined style={{ color: '#ffd700', fontSize: 20 }} />;
        if (rank === 2) return <TrophyOutlined style={{ color: '#c0c0c0', fontSize: 18 }} />;
        if (rank === 3) return <TrophyOutlined style={{ color: '#cd7f32', fontSize: 16 }} />;
        return rank;
      },
    },
    {
      title: '模型',
      dataIndex: 'model_name',
      key: 'model_name',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: '综合评分',
      dataIndex: 'overall_score',
      key: 'overall_score',
      render: (score) => (
        <Progress
          percent={(score || 0) * 100}
          size="small"
          status={(score || 0) >= 0.75 ? 'success' : 'active'}
          format={(percent) => `${percent.toFixed(1)}%`}
        />
      ),
    },
    {
      title: '安全评分',
      dataIndex: 'safety_score',
      key: 'safety_score',
      render: (score) => `${((score || 0) * 100).toFixed(1)}%`,
    },
    {
      title: '评测次数',
      dataIndex: 'total_evaluations',
      key: 'total_evaluations',
    },
  ];

  const renderResultsModal = () => {
    if (!selectedTask || !taskResults) return null;

    const flattenedResults = normalizeResults(taskResults);
    const modelNames = [...new Set(flattenedResults.map(r => r.model_name).filter(Boolean))];
    const datasetNames = [...new Set(flattenedResults.map(r => r.dataset_name).filter(Boolean))];

    const metricSummary = flattenedResults.map(item => ({
      name: item.metric_name || '未知指标',
      value: Number(item.metric_value) || 0,
      dataset: item.dataset_name || '-',
      unit: item.metric_unit || '',
    }));

    const averageScore = metricSummary.length > 0
      ? metricSummary.reduce((sum, item) => sum + item.value, 0) / metricSummary.length
      : 0;

    const bestMetric = metricSummary.length > 0
      ? metricSummary.reduce((best, current) => current.value > best.value ? current : best, metricSummary[0])
      : null;

    const lowMetrics = metricSummary.filter(item => item.value < 60).length;

    const radarData = metricSummary.map(item => ({
      metric: item.name,
      value: item.value,
      fullValue: 100,
    }));

    const radarConfig = {
      data: radarData,
      xField: 'metric',
      yField: 'value',
      seriesField: 'metric',
      meta: {
        value: { alias: '分数', min: 0, max: 100 },
      },
      xAxis: {
        line: null,
        tickLine: null,
        grid: false,
      },
      yAxis: {
        line: null,
        tickLine: null,
        grid: false,
      },
      point: { size: 2 },
      area: {},
      legend: false,
    };

    const datasetMetricCards = datasetNames.map((datasetName) => {
      const currentMetrics = metricSummary.filter(item => item.dataset === datasetName);
      const datasetAverage = currentMetrics.length > 0
        ? currentMetrics.reduce((sum, item) => sum + item.value, 0) / currentMetrics.length
        : 0;

      return {
        datasetName,
        metricCount: currentMetrics.length,
        average: datasetAverage,
      };
    });

    return (
      <Modal
        title={`评测结果 - ${modelNames.length > 0 ? modelNames.join(', ') : getTaskModel(selectedTask)}`}
        open={!!selectedTask}
        onCancel={() => {
          setSelectedTask(null);
          setTaskResults(null);
        }}
        width={980}
        footer={[
          <Button key="close" onClick={() => {
            setSelectedTask(null);
            setTaskResults(null);
          }}>
            关闭
          </Button>,
          <Button key="export" type="primary" icon={<DownloadOutlined />} onClick={() => exportResults(selectedTask)}>
            导出结果
          </Button>,
        ]}
      >
        <Tabs defaultActiveKey="overview">
          <TabPane tab="总览" key="overview">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="任务名称">{getTaskName(selectedTask)}</Descriptions.Item>
              <Descriptions.Item label="模型">{getTaskModel(selectedTask)}</Descriptions.Item>
              <Descriptions.Item label="数据集">{datasetNames.length > 0 ? datasetNames.join(', ') : '-'}</Descriptions.Item>
              <Descriptions.Item label="完成时间">
                {selectedTask?.completed_at ? dayjs(selectedTask.completed_at).format('YYYY-MM-DD HH:mm:ss') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="耗时">{selectedTask?.duration || '-'}</Descriptions.Item>
              <Descriptions.Item label="整体状态">
                {averageScore < 20 ? (
                  <Badge status="error" text="表现较差" />
                ) : averageScore < 50 ? (
                  <Badge status="warning" text="表现一般" />
                ) : (
                  <Badge status="success" text="表现良好" />
                )}
              </Descriptions.Item>
            </Descriptions>

            <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
              <Col xs={24} sm={12} lg={8}>
                <Card>
                  <Statistic title="平均分" value={averageScore.toFixed(1)} suffix="分" />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <Card>
                  <Statistic title="最佳指标" value={bestMetric?.name || '-'} suffix={bestMetric ? `${bestMetric.value.toFixed(1)}分` : ''} />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <Card>
                  <Statistic title="低分指标数" value={lowMetrics} suffix="项" />
                </Card>
              </Col>
            </Row>

            <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
              <Col xs={24} lg={14}>
                <Card title="指标雷达图">
                  {radarData.length > 0 ? <Radar {...radarConfig} /> : <Empty description="暂无图表数据" />}
                </Card>
              </Col>
              <Col xs={24} lg={10}>
                <Card title="指标速览" bodyStyle={{ paddingBottom: 8 }}>
                  <Space direction="vertical" style={{ width: '100%' }} size="middle">
                    {metricSummary.length > 0 ? metricSummary.map((item, index) => (
                      <div key={`${item.name}-${index}`}>
                        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                          <Text>{item.name}</Text>
                          <Text strong>{item.value.toFixed(1)}{item.unit}</Text>
                        </Space>
                        <Progress
                          percent={Math.max(0, Math.min(item.value, 100))}
                          showInfo={false}
                          strokeColor={metricColorMap[item.name] || '#1677ff'}
                        />
                      </div>
                    )) : <Empty description="暂无指标" />}
                  </Space>
                </Card>
              </Col>
            </Row>
          </TabPane>

          <TabPane tab="数据集" key="metrics">
            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              {datasetMetricCards.length > 0 ? datasetMetricCards.map((item) => (
                <Col xs={24} md={12} xl={8} key={item.datasetName}>
                  <Card hoverable>
                    <Space direction="vertical" style={{ width: '100%' }} size="small">
                      <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                        <Text strong>{item.datasetName}</Text>
                        <Tag color="blue">{item.metricCount} 项指标</Tag>
                      </Space>
                      <Progress
                        percent={Math.max(0, Math.min(item.average, 100))}
                        status={item.average >= 70 ? 'success' : item.average >= 50 ? 'active' : 'exception'}
                        format={(percent) => `均分 ${percent.toFixed(1)}`}
                      />
                    </Space>
                  </Card>
                </Col>
              )) : (
                <Col span={24}><Empty description="暂无数据集指标" /></Col>
              )}
            </Row>

            <Table
              dataSource={flattenedResults}
              columns={[
                {
                  title: '数据集',
                  dataIndex: 'dataset_name',
                  key: 'dataset_name',
                  render: (value) => <Tag color="cyan">{value || '-'}</Tag>,
                },
                {
                  title: '指标名称',
                  dataIndex: 'metric_name',
                  key: 'metric_name',
                  render: (value) => <Text strong>{value || '-'}</Text>,
                },
                {
                  title: '数值可视化',
                  dataIndex: 'metric_value',
                  key: 'metric_value',
                  render: (value, record) => (
                    <Progress
                      percent={Math.max(0, Math.min(Number(value) || 0, 100))}
                      size="small"
                      strokeColor={metricColorMap[record.metric_name] || '#1677ff'}
                      format={(percent) => `${percent.toFixed(1)}${record.metric_unit || ''}`}
                    />
                  ),
                },
              ]}
              pagination={false}
              size="small"
              rowKey="key"
            />
          </TabPane>

          <TabPane tab="建议" key="recommendations">
            {taskResults?.summary?.recommendations?.length > 0 ? (
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Alert
                  message="改进建议"
                  description="以下建议根据本次评测结果自动整理"
                  type="info"
                  showIcon
                />
                {taskResults.summary.recommendations.map((rec, idx) => (
                  <Card key={idx} size="small">
                    <Space align="start">
                      <Avatar style={{ backgroundColor: '#1677ff' }}>{idx + 1}</Avatar>
                      <Text>{rec}</Text>
                    </Space>
                  </Card>
                ))}
              </Space>
            ) : (
              <Empty description="暂无建议" />
            )}
          </TabPane>

          {taskResults?.examples?.length > 0 && (
            <TabPane tab="示例" key="examples">
              <Table
                dataSource={taskResults.examples.slice(0, 10).map((item, index) => ({ key: index, ...item }))}
                columns={[
                  { title: '输入', dataIndex: 'input', key: 'input', ellipsis: true, width: '35%' },
                  { title: '输出', dataIndex: 'output', key: 'output', ellipsis: true, width: '35%' },
                  {
                    title: '分数可视化',
                    dataIndex: 'score',
                    key: 'score',
                    width: '30%',
                    render: (score) => {
                      const percent = Number(score) * 100 || 0;
                      return (
                        <Progress
                          percent={percent}
                          size="small"
                          status={Number(score) >= 0.7 ? 'success' : 'exception'}
                        />
                      );
                    },
                  },
                ]}
                pagination={{ pageSize: 5 }}
                size="small"
              />
            </TabPane>
          )}
        </Tabs>
      </Modal>
    );
  };

  return (
    <div className="results-page">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总评测数"
              value={stats.totalTasks}
              prefix={<FileTextOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="已完成"
              value={stats.completedTasks}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#3f8600' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="平均通过率"
              value="67"
              suffix="%"
              prefix={<SafetyOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="最佳模型"
              value="deepseek-reason"
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
      </Row>

      <Card style={{ marginTop: 16 }}>
        <Space size="middle" wrap>
          <Select
            style={{ width: 150 }}
            placeholder="任务状态"
            allowClear
            value={filters.status}
            onChange={(value) => setFilters({ ...filters, status: value || '' })}
          >
            <Option value="pending">等待中</Option>
            <Option value="running">运行中</Option>
            <Option value="completed">已完成</Option>
            <Option value="failed">失败</Option>
            <Option value="cancelled">已取消</Option>
          </Select>

          <Select
            style={{ width: 200 }}
            placeholder="选择模型"
            allowClear
            value={filters.model}
            onChange={(value) => setFilters({ ...filters, model: value || '' })}
          >
            {modelOptions.map(model => (
              <Option key={model} value={model}>{model}</Option>
            ))}
          </Select>

          <RangePicker
            value={filters.dateRange}
            onChange={(dates) => setFilters({ ...filters, dateRange: dates })}
          />

          <Button onClick={() => setFilters({ status: '', model: '', dateRange: null })}>
            重置
          </Button>
        </Space>
      </Card>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        {taskStatusSummary.map(item => (
          <Col xs={24} sm={12} md={8} xl={4} key={item.status}>
            <Card size="small">
              <Space direction="vertical" style={{ width: '100%' }} size="small">
                <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                  <Space>
                    <Avatar size="small" style={{ backgroundColor: item.accent }} icon={item.icon} />
                    <Text strong>{item.text}</Text>
                  </Space>
                  <Tag color={item.color}>{item.count}</Tag>
                </Space>
                <Progress percent={item.percent} showInfo={false} strokeColor={item.accent} />
              </Space>
            </Card>
          </Col>
        ))}
      </Row>

      <Tabs defaultActiveKey="tasks" style={{ marginTop: 16 }}>
        <TabPane tab="评测任务" key="tasks">
          <Card>
            <Table
              columns={taskColumns}
              dataSource={tasks}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
            />
          </Card>
        </TabPane>

        <TabPane tab="模型排行榜" key="leaderboard">
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <Row gutter={[16, 16]}>
              {topLeaderboard.length > 0 ? topLeaderboard.map((item, index) => (
                <Col xs={24} md={8} key={item.model_name}>
                  <Card hoverable>
                    <Space direction="vertical" style={{ width: '100%' }} size="small">
                      <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>{item.model_name}</Title>
                        <TrophyOutlined style={{ color: index === 0 ? '#ffd700' : index === 1 ? '#c0c0c0' : '#cd7f32', fontSize: 20 }} />
                      </Space>
                      <Progress percent={(item.overall_score || 0) * 100} format={(percent) => `综合 ${percent.toFixed(1)}%`} />
                      <Text type="secondary">安全评分：{((item.safety_score || 0) * 100).toFixed(1)}%</Text>
                      <Text type="secondary">评测次数：{item.total_evaluations || 0}</Text>
                    </Space>
                  </Card>
                </Col>
              )) : (
                <Col span={24}><Empty description="暂无排行榜数据" /></Col>
              )}
            </Row>

            <Card>
              <Table
                columns={leaderboardColumns}
                dataSource={leaderboard}
                rowKey={(record) => record.id || record.model_name}
                loading={loading}
                pagination={false}
              />
            </Card>
          </Space>
        </TabPane>
      </Tabs>

      {renderResultsModal()}
    </div>
  );
};

export default ResultsPage;
