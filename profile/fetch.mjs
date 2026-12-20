import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const token = process.env.GITHUB_TOKEN
if (!token) {
  console.log('No GITHUB_TOKEN. Keeping cached data or labelled samples.')
  process.exit(0)
}
const {username} = JSON.parse(readFileSync('config.json'))
async function query(body, cursor=null, id=null) {
  const response = await fetch('https://api.github.com/graphql', {
    method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body: JSON.stringify({query:body,variables:{username,cursor,id}})
  })
  if (!response.ok) throw Error('GitHub HTTP '+response.status)
  const {data,errors} = await response.json()
  if (errors) throw Error(JSON.stringify(errors))
  return data
}
const langFields = 'edges{size node{name color}} pageInfo{hasNextPage endCursor}'
const profile = await query(`query($username:String!){user(login:$username){
  followers{totalCount}
  contributionsCollection {
    totalCommitContributions totalPullRequestContributions totalIssueContributions
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
  }
}}`)
const c = profile.user.contributionsCollection
const data = {username,followers:profile.user.followers.totalCount,commits:c.totalCommitContributions,
  prs:c.totalPullRequestContributions,issues:c.totalIssueContributions,stars:0,repos:0,
  languages:{},calendar:c.contributionCalendar}
let cursor
do {
  const {user} = await query(`query($username:String!,$cursor:String){user(login:$username){
    repositories(first:50,after:$cursor,privacy:PUBLIC,ownerAffiliations:[OWNER]){
      pageInfo{endCursor hasNextPage}
      nodes{id stargazerCount isFork languages(first:50){${langFields}}}
    }
  }}`,cursor)
  for (const repo of user.repositories.nodes) {
    data.repos++
    data.stars += repo.stargazerCount
    if (repo.isFork) continue
    let page = repo.languages
    while (page) {
      for (const {size,node} of page.edges) {
        const entry = data.languages[node.name] ??= {size:0,color:node.color}
        entry.size += size
      }
      if (!page.pageInfo.hasNextPage) break
      page = (await query(`query($id:ID!,$cursor:String){node(id:$id){... on Repository{
        languages(first:50,after:$cursor){${langFields}}
      }}}`,page.pageInfo.endCursor,repo.id)).node.languages
    }
  }
  const info = user.repositories.pageInfo
  cursor = info.hasNextPage && info.endCursor
} while (cursor)
mkdirSync('data',{recursive:true})
writeFileSync('data/github.json',JSON.stringify(data,null,2)+'\n')
