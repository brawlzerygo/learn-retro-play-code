--漆黒の魔王 LV6
--Dark Lucius LV6
--Learn Retro edison version: Dark Lucius LV8 can be Special Summoned only after LV6 really negated an effect: the destroyed monster must have had a Trigger Effect that would have activated right then (not an Ignition Effect like Exiled Force's, not a trigger that doesn't apply like Mysterious Puppeteer's, not Sangan banished by Macro Cosmos or sent to the Deck by Grave Protector); a negation survives a temporary banish (Interdimensional Matter Transporter) but not being flipped face-down (Edison rulings archive).
local s,id=GetID()
function s.initial_effect(c)
	--disable
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e1:SetCode(EVENT_BATTLED)
	e1:SetRange(LOCATION_MZONE)
	e1:SetOperation(s.disop)
	c:RegisterEffect(e1)
	--special summon
	local e2=Effect.CreateEffect(c)
	e2:SetDescription(aux.Stringid(id,0))
	e2:SetCategory(CATEGORY_SPECIAL_SUMMON)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_O)
	e2:SetRange(LOCATION_MZONE)
	e2:SetCode(EVENT_PHASE|PHASE_STANDBY)
	e2:SetCondition(s.spcon)
	e2:SetCost(Cost.SelfToGrave)
	e2:SetTarget(s.sptg)
	e2:SetOperation(s.spop)
	c:RegisterEffect(e2)
end
s.listed_names={58206034,85313220}
s.LVnum=6
s.LVset=SET_DARK_LUCIUS
function s.disop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	local d=Duel.GetAttackTarget()
	if d==c then d=Duel.GetAttacker() end
	if d and d:IsStatus(STATUS_BATTLE_DESTROYED) and d:IsType(TYPE_EFFECT)
		and c:GetFlagEffect(85313220)~=0 and not c:IsStatus(STATUS_BATTLE_DESTROYED) then
		local e1=Effect.CreateEffect(c)
		e1:SetType(EFFECT_TYPE_SINGLE)
		e1:SetCode(EFFECT_DISABLE)
		e1:SetReset(RESET_EVENT|RESETS_STANDARD_EXC_GRAVE)
		d:RegisterEffect(e1)
		-- Edison: count it as negated only once we see where the monster went and that its trigger would have activated there
		local e2=Effect.CreateEffect(c)
		e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
		e2:SetCode(EVENT_BATTLE_DESTROYED)
		e2:SetLabelObject(d)
		e2:SetOperation(s.checkop)
		e2:SetReset(RESET_PHASE|PHASE_DAMAGE)
		Duel.RegisterEffect(e2,tp)
	end
end
-- the events the destroyed monster just went through, by where it ended up
function s.events(d)
	local ev={[EVENT_BATTLE_DESTROYED]=true,[EVENT_DESTROYED]=true,[EVENT_LEAVE_FIELD]=true}
	if d:IsLocation(LOCATION_GRAVE) then ev[EVENT_TO_GRAVE]=true end
	if d:IsLocation(LOCATION_REMOVED) then ev[EVENT_REMOVE]=true end
	if d:IsLocation(LOCATION_DECK|LOCATION_EXTRA) then ev[EVENT_TO_DECK]=true end
	if d:IsLocation(LOCATION_HAND) then ev[EVENT_TO_HAND]=true end
	return ev
end
-- would one of d's own Trigger Effects have activated for these events if it weren't negated?
function s.wouldtrigger(d)
	local evs=s.events(d)
	local p=d:GetControler()
	local eg=Group.FromCards(d)
	local r,rp=d:GetReason(),d:GetReasonPlayer()
	for _,te in ipairs({d:GetOwnEffects()}) do
		if te:IsHasType(EFFECT_TYPE_TRIGGER_O+EFFECT_TYPE_TRIGGER_F) and evs[te:GetCode()] then
			local ok=true
			local cond,cost,tg=te:GetCondition(),te:GetCost(),te:GetTarget()
			if ok and cond then local s1,v=pcall(cond,te,p,eg,p,0,nil,r,rp) ok=s1 and v end
			if ok and cost then local s1,v=pcall(cost,te,p,eg,p,0,nil,r,rp,0) ok=s1 and v end
			if ok and tg then local s1,v=pcall(tg,te,p,eg,p,0,nil,r,rp,0) ok=s1 and v end
			if ok then return true end
		end
	end
	return false
end
function s.checkop(e,tp,eg,ep,ev,re,r,rp)
	local d=e:GetLabelObject()
	if not (d and eg:IsContains(d)) then return end
	e:Reset()
	local c=e:GetOwner()
	if c:IsLocation(LOCATION_MZONE) and c:IsFaceup() and s.wouldtrigger(d) then
		-- kept through a temporary banish (Interdimensional Matter Transporter), lost when flipped face-down or when it leaves
		c:RegisterFlagEffect(id,RESET_EVENT|(RESETS_STANDARD&~(RESET_LEAVE|RESET_TEMP_REMOVE))|RESET_PHASE|PHASE_END|RESET_SELF_TURN,0,2)
	end
end
function s.spcon(e,tp,eg,ep,ev,re,r,rp)
	return tp==Duel.GetTurnPlayer() and e:GetHandler():GetFlagEffect(id)~=0
end
function s.spfilter(c,e,tp)
	return c:IsCode(58206034) and c:IsCanBeSpecialSummoned(e,0,tp,true,true)
end
function s.sptg(e,tp,eg,ep,ev,re,r,rp,chk)
	local ft=Duel.GetLocationCount(tp,LOCATION_MZONE)
	if e:GetHandler():GetSequence()<5 then ft=ft+1 end
	if chk==0 then return ft>0 and Duel.IsExistingMatchingCard(s.spfilter,tp,LOCATION_HAND|LOCATION_DECK,0,1,nil,e,tp) end
	Duel.SetOperationInfo(0,CATEGORY_SPECIAL_SUMMON,nil,1,tp,LOCATION_HAND|LOCATION_DECK)
end
function s.spop(e,tp,eg,ep,ev,re,r,rp)
	if Duel.GetLocationCount(tp,LOCATION_MZONE)<=0 then return end
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_SPSUMMON)
	local tc=Duel.SelectMatchingCard(tp,s.spfilter,tp,LOCATION_HAND|LOCATION_DECK,0,1,1,nil,e,tp):GetFirst()
	if tc and Duel.SpecialSummon(tc,0,tp,tp,true,true,POS_FACEUP)>0 then
		tc:RegisterFlagEffect(id,RESET_EVENT|RESETS_STANDARD&~(RESET_LEAVE|RESET_TEMP_REMOVE),0,0)
		tc:CompleteProcedure()
	end
end